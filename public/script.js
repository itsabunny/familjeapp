const API_URL = 'http://localhost:3000/api';
const familyMembers = ['Kvackies', 'Nin', 'Hoo', 'Apa'];
const days = ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag', 'Söndag'];

let activities = [];
let medicines = [];
let shoppingItems = [];
let currentDay = 1;

document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initSchedule();
    initMedicines();
    initShopping();
    initModals();
    loadData();
});

async function loadData() {
    await Promise.all([
        loadActivities(),
        loadMedicines(),
        loadShopping()
    ]);
}

async function loadActivities() {
    const response = await fetch(`${API_URL}/activities`);
    activities = await response.json();
    renderSchedule();
}

async function loadMedicines() {
    const response = await fetch(`${API_URL}/medicines`);
    medicines = await response.json();
    renderMedicines();
}

async function loadShopping() {
    const response = await fetch(`${API_URL}/shopping`);
    shoppingItems = await response.json();
    renderShopping();
    
    const suggestionsResponse = await fetch(`${API_URL}/shopping/suggestions`);
    const suggestions = await suggestionsResponse.json();
    const datalist = document.getElementById('shoppingSuggestions');
    datalist.innerHTML = suggestions.map(s => `<option value="${s}">`).join('');
}

function initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.dataset.tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(targetTab).classList.add('active');
        });
    });
}

function initSchedule() {
    const scheduleDay = document.getElementById('scheduleDay');
    const today = new Date().getDay();
    scheduleDay.value = today;
    currentDay = today;
    
    scheduleDay.addEventListener('change', (e) => {
        currentDay = Number.parseInt(e.target.value);
        renderSchedule();
    });
    
    renderSchedule();
    
    const participantsGroup = document.getElementById('participantsGroup');
    familyMembers.forEach((member, index) => {
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = index;
        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(member));
        participantsGroup.appendChild(label);
    });
}

function renderSchedule() {
    const timeColumnLeft = document.getElementById('timeColumnLeft');
    const timeColumnRight = document.getElementById('timeColumnRight');
    const personHeaders = document.getElementById('personHeaders');
    const timelineGrid = document.getElementById('timelineGrid');
    
    timeColumnLeft.innerHTML = '';
    timeColumnRight.innerHTML = '';
    
    for (let hour = 0; hour < 24; hour++) {
        const timeSlot = document.createElement('div');
        timeSlot.className = 'time-slot';
        timeSlot.textContent = `${hour.toString().padStart(2, '0')}:00`;
        timeColumnLeft.appendChild(timeSlot.cloneNode(true));
        timeColumnRight.appendChild(timeSlot);
    }
    
    personHeaders.innerHTML = '';
    familyMembers.forEach(member => {
        const header = document.createElement('div');
        header.className = 'person-header';
        header.textContent = member;
        personHeaders.appendChild(header);
    });
    
    timelineGrid.innerHTML = '';
    familyMembers.forEach((member, personIndex) => {
        const timeline = document.createElement('div');
        timeline.className = 'person-timeline';
        
        const personActivities = activities.filter(act => 
            act.participants.includes(personIndex) && act.day === currentDay
        );
        
        personActivities.forEach(activity => {
            const activityBlock = document.createElement('div');
            activityBlock.className = 'activity-block';
            
            const [startHour, startMin] = activity.start_time.split(':').map(Number);
            const [endHour, endMin] = activity.end_time.split(':').map(Number);
            
            const startMinutes = startHour * 60 + startMin;
            const endMinutes = endHour * 60 + endMin;
            const duration = endMinutes - startMinutes;
            
            const top = (startMinutes / 1440) * 1440;
            const height = (duration / 1440) * 1440;
            
            activityBlock.style.top = `${top}px`;
            activityBlock.style.height = `${height}px`;
            
            activityBlock.innerHTML = `
                <div class="name">${activity.name}</div>
                <div class="time">${activity.start_time} - ${activity.end_time}</div>
                <button class="delete-btn" onclick="deleteActivity(${activity.id})">×</button>
            `;
            
            timeline.appendChild(activityBlock);
        });
        
        timelineGrid.appendChild(timeline);
    });
}

function initMedicines() {
    renderMedicines();
    
    const medicinePersonSelect = document.getElementById('medicinePerson');
    familyMembers.forEach((member, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = member;
        medicinePersonSelect.appendChild(option);
    });
}

function renderMedicines() {
    const medicineList = document.getElementById('medicineList');
    medicineList.innerHTML = '';

    medicines.forEach(medicine => {
        const card = document.createElement('div');
        card.className = 'medicine-card';

        const frequencyText = {
            'daily': 'Dagligen',
            'twice': 'Två gånger per dag',
            'three': 'Tre gånger per dag',
            'weekly': 'En gång i veckan',
            'asneeded': 'Vid behov'
        }[medicine.frequency];

        const times = medicine.times ? medicine.times.split(',').map(t => t.trim()) : [''];

        card.innerHTML = `
            <h3>${medicine.name}</h3>
            <div class="person-name-med">${familyMembers[medicine.person]}</div>
            <div class="frequency">${frequencyText}</div>
            <div class="medicine-doses" id="doses-${medicine.id}"></div>
            <button class="delete-medicine" onclick="deleteMedicine(${medicine.id})">Ta bort</button>
        `;

        medicineList.appendChild(card);

        const dosesDiv = document.getElementById(`doses-${medicine.id}`);
        times.forEach((time, index) => {
            const doseItem = document.createElement('div');
            doseItem.className = 'dose-item';
            const checked = medicine.taken?.[index] ? 'checked' : '';
            doseItem.innerHTML = `
                <input type="checkbox" id="dose-${medicine.id}-${index}" ${checked}
                    onchange="toggleDose(${medicine.id}, ${index})">
                <label for="dose-${medicine.id}-${index}">${time || 'Dosering'}</label>
            `;
            if (checked) doseItem.classList.add('checked');
            dosesDiv.appendChild(doseItem);
        });
    });
}

async function toggleDose(medicineId, doseIndex) {
    await fetch(`${API_URL}/medicines/${medicineId}/toggle-dose`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doseIndex })
    });
    await loadMedicines();
}

async function deleteMedicine(id) {
    await fetch(`${API_URL}/medicines/${id}`, { method: 'DELETE' });
    await loadMedicines();
}

function initShopping() {
    renderShopping();
}

function renderShopping() {
    const shoppingList = document.getElementById('shoppingList');
    shoppingList.innerHTML = '';

    if (shoppingItems.length === 0) {
        shoppingList.innerHTML = '<p style="text-align: center; color: #666;">Inga varor i listan</p>';
        return;
    }

    shoppingItems.forEach(item => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'shopping-item';
        if (item.checked) itemDiv.classList.add('checked');

        itemDiv.innerHTML = `
            <input type="checkbox" ${item.checked ? 'checked' : ''} 
                onchange="toggleShoppingItem(${item.id})">
            <div class="item-text">${item.name}</div>
            <div class="quantity">${item.quantity || ''}</div>
            <button class="delete-btn" onclick="deleteShoppingItem(${item.id})">Ta bort</button>
        `;

        shoppingList.appendChild(itemDiv);
    });
}

async function toggleShoppingItem(id) {
    await fetch(`${API_URL}/shopping/${id}/toggle`, { method: 'PUT' });
    await loadShopping();
}

async function deleteShoppingItem(id) {
    await fetch(`${API_URL}/shopping/${id}`, { method: 'DELETE' });
    await loadShopping();
}

function initModals() {
    const activityModal = document.getElementById('activityModal');
    const medicineModal = document.getElementById('medicineModal');
    const shoppingModal = document.getElementById('shoppingModal');

    document.getElementById('addActivityBtn').addEventListener('click', () => {
        document.getElementById('activityDay').value = currentDay;
        activityModal.classList.add('show');
    });

    document.getElementById('addMedicineBtn').addEventListener('click', () => {
        medicineModal.classList.add('show');
    });

    document.getElementById('addShoppingBtn').addEventListener('click', () => {
        shoppingModal.classList.add('show');
    });

    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', () => {
            activityModal.classList.remove('show');
            medicineModal.classList.remove('show');
            shoppingModal.classList.remove('show');
        });
    });

    globalThis.addEventListener('click', (e) => {
        if (e.target === activityModal) activityModal.classList.remove('show');
        if (e.target === medicineModal) medicineModal.classList.remove('show');
        if (e.target === shoppingModal) shoppingModal.classList.remove('show');
    });

    document.getElementById('activityForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('activityName').value;
        const start_time = document.getElementById('activityStart').value;
        const end_time = document.getElementById('activityEnd').value;
        const day = Number.parseInt(document.getElementById('activityDay').value);
        const recurrence = document.getElementById('activityRecurrence').value;

        const participants = [];
        document.querySelectorAll('#participantsGroup input:checked').forEach(checkbox => {
            participants.push(Number.parseInt(checkbox.value));
        });

        if (participants.length === 0) {
            alert('Välj minst en deltagare');
            return;
        }

        await fetch(`${API_URL}/activities`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, start_time, end_time, day, recurrence, participants })
        });

        await loadActivities();
        activityModal.classList.remove('show');
        e.target.reset();
    });

    document.getElementById('medicineForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = document.getElementById('medicineName').value;
        const person = Number.parseInt(document.getElementById('medicinePerson').value);
        const frequency = document.getElementById('medicineFrequency').value;
        const times = document.getElementById('medicineTimes').value;

        await fetch(`${API_URL}/medicines`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, person, frequency, times })
        });

        await loadMedicines();
        medicineModal.classList.remove('show');
        e.target.reset();
    });

    document.getElementById('shoppingForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('shoppingItem').value;
        const quantity = document.getElementById('shoppingQuantity').value;

        await fetch(`${API_URL}/shopping`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, quantity })
        });

        await loadShopping();
        shoppingModal.classList.remove('show');
        e.target.reset();
    });
}

async function deleteActivity(id) {
    await fetch(`${API_URL}/activities/${id}`, { method: 'DELETE' });
    await loadActivities();
}
