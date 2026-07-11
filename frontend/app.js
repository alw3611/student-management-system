// Config
// Use a relative API URL so the frontend works when served from the backend origin
const API_URL = '/api';

// State
let students = [];

// DOM Elements
const studentsTableBody = document.getElementById('students-table-body');
const totalStudentsCountEl = document.getElementById('total-students-count');
const avgAgeValueEl = document.getElementById('avg-age-value');
const searchInput = document.getElementById('search-input');
const addStudentBtn = document.getElementById('add-student-btn');
const studentModal = document.getElementById('student-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');
const studentForm = document.getElementById('student-form');
const modalTitle = document.getElementById('modal-title');
const toastContainer = document.getElementById('toast-container');

// Form Inputs
const studentIdInput = document.getElementById('student-id');
const studentNameInput = document.getElementById('student-name');
const studentRollInput = document.getElementById('student-roll');
const studentCourseInput = document.getElementById('student-course');
const studentAgeInput = document.getElementById('student-age');

// Listeners
document.addEventListener('DOMContentLoaded', init);
addStudentBtn.addEventListener('click', () => openModal());
closeModalBtn.addEventListener('click', closeModal);
cancelModalBtn.addEventListener('click', closeModal);
studentForm.addEventListener('submit', handleFormSubmit);
searchInput.addEventListener('input', handleSearch);

// Toast Notification helper
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    if (type === 'warning') icon = 'fa-triangle-exclamation';
    
    toast.innerHTML = `
        <i class="fa-solid ${icon}"></i>
        <span>${message}</span>
    `;
    
    toastContainer.appendChild(toast);
    
    // Animate out after 3 seconds
    setTimeout(() => {
        toast.classList.add('toast-out');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 3500);
}

// Init
function init() {
    fetchStudents();
}

// Fetch all students from backend
async function fetchStudents() {
    showLoading();
    try {
        const response = await fetch(`${API_URL}/students`);
        if (!response.ok) {
            throw new Error(`Server status: ${response.status}`);
        }
        students = await response.json();
        renderTable(students);
        updateStats(students);
    } catch (error) {
        console.error('Error fetching students:', error);
        showErrorState('Failed to fetch students. Ensure the backend server and MySQL database are running.');
        showToast('Error connecting to backend database server', 'error');
    }
}

// Render student table
function renderTable(studentList) {
    studentsTableBody.innerHTML = '';
    
    if (studentList.length === 0) {
        studentsTableBody.innerHTML = `
            <tr class="empty-row">
                <td colspan="5">
                    <div class="empty-container">
                        <i class="fa-solid fa-folder-open"></i>
                        <span>No student records found</span>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    studentList.forEach(student => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${escapeHTML(student.name)}</strong></td>
            <td><code>${escapeHTML(student.roll_no)}</code></td>
            <td>${escapeHTML(student.course)}</td>
            <td>${student.age}</td>
            <td class="text-right">
                <div class="actions-cell">
                    <button class="btn-icon-only btn-edit" title="Edit Student" onclick="editStudent(${student.id})">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button class="btn-icon-only btn-delete" title="Delete Student" onclick="deleteStudent(${student.id})">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            </td>
        `;
        studentsTableBody.appendChild(tr);
    });
}

// Update aggregate stats cards
function updateStats(studentList) {
    totalStudentsCountEl.textContent = studentList.length;
    
    if (studentList.length === 0) {
        avgAgeValueEl.textContent = '0';
        return;
    }
    
    const totalAge = studentList.reduce((sum, s) => sum + Number(s.age), 0);
    const avgAge = totalAge / studentList.length;
    avgAgeValueEl.textContent = avgAge.toFixed(1);
}

// Handle real-time searching / filtering
function handleSearch(e) {
    const query = e.target.value.toLowerCase().trim();
    if (!query) {
        renderTable(students);
        return;
    }
    
    const filtered = students.filter(student => 
        student.name.toLowerCase().includes(query) ||
        student.roll_no.toLowerCase().includes(query) ||
        student.course.toLowerCase().includes(query)
    );
    renderTable(filtered);
}

// Open modal for either Add or Edit
function openModal(student = null) {
    studentForm.reset();
    
    if (student) {
        modalTitle.textContent = 'Edit Student Details';
        studentIdInput.value = student.id;
        studentNameInput.value = student.name;
        studentRollInput.value = student.roll_no;
        studentCourseInput.value = student.course;
        studentAgeInput.value = student.age;
    } else {
        modalTitle.textContent = 'Add New Student';
        studentIdInput.value = '';
    }
    
    studentModal.classList.add('active');
}

// Close modal
function closeModal() {
    studentModal.classList.remove('active');
    studentForm.reset();
}

// Handle Form Submission (Add or Edit)
async function handleFormSubmit(e) {
    e.preventDefault();
    
    const id = studentIdInput.value;
    const name = studentNameInput.value.trim();
    const roll_no = studentRollInput.value.trim();
    const course = studentCourseInput.value.trim();
    const age = parseInt(studentAgeInput.value, 10);
    
    if (!name || !roll_no || !course || isNaN(age)) {
        showToast('All fields are required and age must be valid', 'warning');
        return;
    }
    
    const studentData = { name, roll_no, course, age };
    const isEditMode = !!id;
    
    try {
        let response;
        if (isEditMode) {
            response = await fetch(`${API_URL}/students/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(studentData)
            });
        } else {
            response = await fetch(`${API_URL}/students`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(studentData)
            });
        }
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Server error occurred');
        }
        
        showToast(isEditMode ? 'Student details updated' : 'Student registered successfully', 'success');
        closeModal();
        fetchStudents();
    } catch (error) {
        console.error('Submit error:', error);
        showToast(error.message, 'error');
    }
}

// Setup edit student event (called inline from table buttons)
window.editStudent = function(id) {
    const student = students.find(s => s.id === id);
    if (student) {
        openModal(student);
    }
};

// Setup delete student event
window.deleteStudent = async function(id) {
    if (!confirm('Are you sure you want to delete this student record?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/students/${id}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Failed to delete student');
        }
        
        showToast('Student record deleted successfully', 'success');
        fetchStudents();
    } catch (error) {
        console.error('Delete error:', error);
        showToast(error.message, 'error');
    }
};

// Show Loading State
function showLoading() {
    studentsTableBody.innerHTML = `
        <tr class="loading-row">
            <td colspan="5">
                <div class="spinner-container">
                    <div class="spinner"></div>
                    <span>Loading student registry...</span>
                </div>
            </td>
        </tr>
    `;
}

// Show Error Message inside the Table
function showErrorState(message) {
    studentsTableBody.innerHTML = `
        <tr class="empty-row">
            <td colspan="5">
                <div class="empty-container" style="color: var(--danger);">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <span>${message}</span>
                </div>
            </td>
        </tr>
    `;
}

// Simple HTML escaping helper to prevent XSS
function escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}
