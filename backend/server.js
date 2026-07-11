const express = require('express');
const cors = require('cors');
require('dotenv').config();
const path = require('path');
const { pool, testConnection } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes

// 1. Health check & DB status
app.get('/api/health', async (req, res) => {
  const dbConnected = await testConnection();
  res.json({
    status: 'ok',
    database: dbConnected ? 'connected' : 'disconnected'
  });
});

// 2. Get all students
app.get('/api/students', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM students ORDER BY id DESC');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ error: 'Internal Server Error', details: error.message });
  }
});

// 3. Add a new student
app.post('/api/students', async (req, res) => {
  const { name, roll_no, course, age } = req.body;

  // Simple validation
  if (!name || !roll_no || !course || age === undefined) {
    return res.status(400).json({ error: 'All fields (name, roll_no, course, age) are required' });
  }

  const parsedAge = parseInt(age, 10);
  if (isNaN(parsedAge) || parsedAge <= 0) {
    return res.status(400).json({ error: 'Age must be a positive number' });
  }

  try {
    // Check if roll number already exists
    const [existing] = await pool.query('SELECT id FROM students WHERE roll_no = ?', [roll_no]);
    if (existing.length > 0) {
      return res.status(409).json({ error: `Roll number '${roll_no}' already exists` });
    }

    const [result] = await pool.query(
      'INSERT INTO students (name, roll_no, course, age) VALUES (?, ?, ?, ?)',
      [name.trim(), roll_no.trim(), course.trim(), parsedAge]
    );

    res.status(201).json({
      message: 'Student added successfully',
      student: {
        id: result.insertId,
        name,
        roll_no,
        course,
        age: parsedAge
      }
    });
  } catch (error) {
    console.error('Error adding student:', error);
    res.status(500).json({ error: 'Internal Server Error', details: error.message });
  }
});

// 4. Update a student
app.put('/api/students/:id', async (req, res) => {
  const { id } = req.params;
  const { name, roll_no, course, age } = req.body;

  // Simple validation
  if (!name || !roll_no || !course || age === undefined) {
    return res.status(400).json({ error: 'All fields (name, roll_no, course, age) are required' });
  }

  const parsedAge = parseInt(age, 10);
  if (isNaN(parsedAge) || parsedAge <= 0) {
    return res.status(400).json({ error: 'Age must be a positive number' });
  }

  try {
    // Check if student exists
    const [student] = await pool.query('SELECT id FROM students WHERE id = ?', [id]);
    if (student.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Check if the updated roll_no conflicts with another student
    const [conflict] = await pool.query('SELECT id FROM students WHERE roll_no = ? AND id != ?', [roll_no, id]);
    if (conflict.length > 0) {
      return res.status(409).json({ error: `Roll number '${roll_no}' is already assigned to another student` });
    }

    await pool.query(
      'UPDATE students SET name = ?, roll_no = ?, course = ?, age = ? WHERE id = ?',
      [name.trim(), roll_no.trim(), course.trim(), parsedAge, id]
    );

    res.json({
      message: 'Student updated successfully',
      student: {
        id: parseInt(id, 10),
        name,
        roll_no,
        course,
        age: parsedAge
      }
    });
  } catch (error) {
    console.error('Error updating student:', error);
    res.status(500).json({ error: 'Internal Server Error', details: error.message });
  }
});

// 5. Delete a student
app.delete('/api/students/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const [student] = await pool.query('SELECT id FROM students WHERE id = ?', [id]);
    if (student.length === 0) {
      return res.status(404).json({ error: 'Student not found' });
    }

    await pool.query('DELETE FROM students WHERE id = ?', [id]);
    res.json({ message: 'Student deleted successfully' });
  } catch (error) {
    console.error('Error deleting student:', error);
    res.status(500).json({ error: 'Internal Server Error', details: error.message });
  }
});

// Serve frontend static files (so the app can be opened at http://localhost:5000/)
const frontendPath = path.join(__dirname, '..', 'frontend');
app.use(express.static(frontendPath));

// SPA fallback: for any non-API GET request, serve index.html
app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Start the server and test db connection
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  await testConnection();
});
