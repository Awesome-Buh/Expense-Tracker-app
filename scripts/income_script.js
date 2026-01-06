const API_URL = 'http://localhost:5000/api';

let authToken = localStorage.getItem('authToken');
let currentUserId = localStorage.getItem('userId');

// DOM Elements
const incomeForm = document.getElementById('incomeForm');
const amountInput = document.getElementById('amount');
const descriptionInput = document.getElementById('description');
const categorySelect = document.getElementById('category');
const dateInput = document.getElementById('date');
const paymentMethodSelect = document.getElementById('paymentMethod');
const notesTextarea = document.getElementById('notes');
const saveBtn = document.getElementById('saveBtn');
const resetBtn = document.getElementById('resetBtn');
const incomesList = document.getElementById('incomesList');
const totalIncomeEl = document.getElementById('totalIncome');
const incomeCountEl = document.getElementById('incomeCount');
const averageIncomeEl = document.getElementById('averageIncome');
const successModal = document.getElementById('successModal');
const addAnotherBtn = document.getElementById('addAnother');
const goToDashboardBtn = document.getElementById('goToDashboard');
const viewAllIncomes = document.getElementById('viewAllIncomes');

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log('🔧 Income page initialized');
    console.log('Auth Token:', authToken ? 'Present' : 'Missing');
    console.log('User ID:', currentUserId);
    
    // Check authentication
    if (!authToken || !currentUserId) {
        alert('Please login first');
        window.location.href = 'login.html';
        return;
    }
    
    // Set today's date
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;
    dateInput.min = '2000-01-01';
    dateInput.max = today;
    
    // Add currency symbol to amount input
    const currencySymbol = document.createElement('span');
    currencySymbol.className = 'currency-symbol';
    currencySymbol.textContent = '$';
    
    const amountContainer = amountInput.closest('.input-with-icon');
    if (amountContainer) {
        amountContainer.appendChild(currencySymbol);
    }
    
    // Load recent incomes and stats
    loadRecentIncomes();
    loadIncomeStats();
    loadCategories();
    
    // Setup event listeners
    setupEventListeners();
});

// Setup all event listeners
function setupEventListeners() {
    // Form submission
    incomeForm.addEventListener('submit', saveIncome);
    
    // Reset button
    resetBtn.addEventListener('click', resetForm);
    
    // Modal buttons
    addAnotherBtn.addEventListener('click', () => {
        successModal.style.display = 'none';
        resetForm();
        amountInput.focus();
    });
    
    goToDashboardBtn.addEventListener('click', () => {
        window.location.href = 'index.html';
    });
    
    // View all incomes
    if (viewAllIncomes) {
        viewAllIncomes.addEventListener('click', (e) => {
            e.preventDefault();
            window.location.href = 'income-history.html';
        });
    }
}

// Save income to backend
async function saveIncome(e) {
    e.preventDefault();
    
    // Validate form
    const amount = parseFloat(amountInput.value);
    const description = descriptionInput.value.trim();
    const categoryValue = categorySelect.value;
    const paymentMethodValue = paymentMethodSelect.value;
    
    if (!amount || amount <= 0) {
        alert('Please enter a valid amount');
        amountInput.focus();
        return;
    }
    
    if (!description) {
        alert('Please enter an income source');
        descriptionInput.focus();
        return;
    }
    
    // Prepare income data
    const incomeData = {
        user_id: parseInt(currentUserId),
        amount: amount,
        description: description,
        type: 'income',
        date: dateInput.value,
        category_id: categoryValue ? parseInt(categoryValue) : null,
        payment_method: paymentMethodValue || null,
        notes: notesTextarea.value.trim() || null
    };
    
    console.log('📝 Saving income:', incomeData);
    
    // Show loading
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
    saveBtn.disabled = true;
    
    try {
        const response = await fetch(`${API_URL}/transactions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(incomeData)
        });
        
        const data = await response.json();
        console.log('📦 Response:', data);
        
        if (response.ok) {
            // Show success modal
            document.getElementById('successMessage').textContent = 
                `Income of $${amount.toFixed(2)} saved successfully!`;
            successModal.style.display = 'flex';
            
            // Refresh data
            loadRecentIncomes();
            loadIncomeStats();
            
            console.log('✅ Income saved successfully');
        } else {
            throw new Error(data.error || `Failed to save income: ${response.status}`);
        }
    } catch (error) {
        console.error('❌ Error saving income:', error);
        alert(`Failed to save income: ${error.message}`);
    } finally {
        // Reset button
        saveBtn.innerHTML = '<i class="fas fa-check-circle"></i> Save Income';
        saveBtn.disabled = false;
    }
}

// Load recent incomes
async function loadRecentIncomes() {
    try {
        console.log('🔍 Loading recent incomes...');
        
        const response = await fetch(`${API_URL}/transactions?type=income&limit=5`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        console.log('📊 Response status:', response.status);
        
        if (!response.ok) {
            throw new Error(`Failed to load incomes: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('📊 Incomes data:', data);
        
        if (data.success && data.transactions && data.transactions.length > 0) {
            displayRecentIncomes(data.transactions);
        } else {
            showEmptyIncomes();
        }
    } catch (error) {
        console.error('❌ Error loading incomes:', error);
        showEmptyIncomes();
    }
}

// Display recent incomes
function displayRecentIncomes(incomes) {
    incomesList.innerHTML = '';
    
    incomes.forEach(income => {
        const incomeItem = document.createElement('div');
        incomeItem.className = 'income-item';
        
        const date = new Date(income.date).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
        });
        
        incomeItem.innerHTML = `
            <div class="income-header">
                <span class="income-source">${income.description || 'No description'}</span>
                <span class="income-amount">+$${parseFloat(income.amount).toFixed(2)}</span>
            </div>
            <div class="income-date">
                <i class="far fa-calendar"></i>
                ${date} • ${income.category_name || 'Uncategorized'}
            </div>
        `;
        
        incomesList.appendChild(incomeItem);
    });
}

// Show empty state for incomes
function showEmptyIncomes() {
    incomesList.innerHTML = `
        <div class="empty-state">
            <i class="fas fa-money-bill-wave"></i>
            <p>No income recorded yet</p>
            <p class="small-text">Start by adding your first income above</p>
        </div>
    `;
}

// Load income statistics
async function loadIncomeStats() {
    try {
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();
        const startOfMonth = `${currentYear}-${currentMonth.toString().padStart(2, '0')}-01`;
        
        const lastDay = new Date(currentYear, currentMonth, 0).getDate();
        const endOfMonth = `${currentYear}-${currentMonth.toString().padStart(2, '0')}-${lastDay}`;
        
        console.log('📈 Loading stats for:', startOfMonth, 'to', endOfMonth);
        
        const response = await fetch(
            `${API_URL}/transactions?type=income&startDate=${startOfMonth}&endDate=${endOfMonth}`,
            {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            }
        );
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                updateIncomeStats(data.transactions || []);
            } else {
                console.log('📈 No stats data available');
            }
        } else {
            console.error('Failed to load stats:', response.status);
        }
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// Format currency
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 2
    }).format(amount);
}

// Update income statistics
function updateIncomeStats(incomes) {
    console.log('📊 Updating stats with', incomes.length, 'incomes');
    
    const total = incomes.reduce((sum, income) => sum + parseFloat(income.amount), 0);
    const count = incomes.length;
    const average = count > 0 ? total / count : 0;
    
    totalIncomeEl.textContent = `$${total.toFixed(2)}`;
    incomeCountEl.textContent = count;
    averageIncomeEl.textContent = `$${average.toFixed(2)}`;
}

// Reset form
function resetForm() {
    incomeForm.reset();
    
    // Set today's date again
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;
    
    amountInput.focus();
}

// Load categories from backend
async function loadCategories() {
    try {
        console.log('📂 Loading categories...');
        
        const response = await fetch(`${API_URL}/categories`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (!response.ok) {
            console.warn('⚠️ Failed to load categories, using defaults');
            return;
        }
        
        const data = await response.json();
        const categories = data.categories || data.data || [];
        
        if (categories.length > 0) {
            console.log('✅ Loaded', categories.length, 'categories');
            populateCategories(categories);
        }
    } catch (error) {
        console.warn('⚠️ Error loading categories:', error);
        // Keep using the hardcoded categories if fetch fails
    }
}

// Populate category select with dynamic categories
function populateCategories(categories) {
    categorySelect.innerHTML = '<option value="">Select a category (optional)</option>';
    
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat.id;
        option.textContent = cat.name;
        categorySelect.appendChild(option);
    });
}

// Close modal when clicking outside
window.addEventListener('click', (e) => {
    if (e.target === successModal) {
        successModal.style.display = 'none';
    }
});