document.addEventListener('DOMContentLoaded', () => {
    const teamList = document.getElementById('team-list');
    const statusTableBody = document.querySelector('#statusTable tbody');
    const rosterEditor = document.getElementById('roster-editor');
    const btnSaveRoster = document.getElementById('btn-save-roster');
    const btnViewHistory = document.getElementById('btn-view-history');
    const historyModal = document.getElementById('history-modal');
    const historyList = document.getElementById('roster-history-list');
    const closeModal = document.querySelector('.close-modal');

    // Sidebar Elements
    const sidebar = document.getElementById('sidebar');
    const btnCloseSidebar = document.getElementById('btn-close-sidebar');
    const btnShowSidebar = document.getElementById('btn-show-sidebar');

    // Load state
    let state = JSON.parse(localStorage.getItem('labTaskState'));
    let globalHistory = JSON.parse(localStorage.getItem('labTaskHistory')) || [];
    let customRoster = JSON.parse(localStorage.getItem('labTaskCustomRoster'));
    let rosterHistory = JSON.parse(localStorage.getItem('labTaskRosterHistory')) || [];

    // Apply Custom Roster if exists
    if (customRoster) {
        TASKS.forEach(task => {
            const specialTasks = ["200ul tip filling", "10ul tip filling", "Thrombin", "FPLC column wash with 0.5M NaOH (once/month)", "Computer area cleaning"];
            if (!specialTasks.includes(task.name)) {
                task.roster = [...customRoster];
            }
        });
    }

    // Initialize Editor
    const currentRoster = customRoster || STANDARD_TEAM;
    if (rosterEditor) {
        rosterEditor.value = currentRoster.join(', ');
    }

    // Initialize State if empty
    if (!state) {
        state = {};
        TASKS.forEach((task, index) => {
            const config = INITIAL_STATE_CONFIG[index];
            if (config) {
                const currentIndex = task.roster.indexOf(config.current);
                const skipIndices = config.skips.map(name => task.roster.indexOf(name)).filter(i => i !== -1);

                state[index] = {
                    currentIndex: currentIndex !== -1 ? currentIndex : 0,
                    skips: skipIndices,
                    extras: []
                };
            } else {
                state[index] = {
                    currentIndex: 0,
                    skips: [],
                    extras: []
                };
            }
        });
        saveAndRender();
    } else {
        TASKS.forEach((task, index) => {
            if (!state[index]) {
                state[index] = { currentIndex: 0, skips: [], extras: [] };
            } else if (!state[index].extras) {
                state[index].extras = [];
            }
        });
    }

    // Sidebar Toggle Logic
    if (btnCloseSidebar) {
        btnCloseSidebar.addEventListener('click', () => {
            sidebar.classList.add('collapsed');
            btnShowSidebar.style.display = 'block';
        });
    }

    if (btnShowSidebar) {
        btnShowSidebar.addEventListener('click', () => {
            sidebar.classList.remove('collapsed');
            btnShowSidebar.style.display = 'none';
        });
    }

    // Render Sidebar
    const allPeopleSet = new Set();
    TASKS.forEach(task => {
        task.roster.forEach(p => allPeopleSet.add(p));
    });
    const allPeople = Array.from(allPeopleSet).sort();

    allPeople.forEach(person => {
        const link = document.createElement('a');
        link.className = 'draggable-person';
        link.textContent = person;
        link.href = `profile.html?name=${encodeURIComponent(person)}`;
        link.draggable = true;

        link.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', person);
            e.dataTransfer.effectAllowed = 'copy';
        });

        teamList.appendChild(link);
    });

    // Roster Editor Events
    if (btnSaveRoster) {
        btnSaveRoster.addEventListener('click', () => {
            const newRosterStr = rosterEditor.value;
            const newRoster = newRosterStr.split(',').map(s => s.trim()).filter(s => s.length > 0);

            if (newRoster.length === 0) {
                alert("Roster cannot be empty.");
                return;
            }

            localStorage.setItem('labTaskCustomRoster', JSON.stringify(newRoster));

            const logEntry = {
                timestamp: new Date().toISOString(),
                details: `Roster updated. New count: ${newRoster.length}. Names: ${newRoster.join(', ')}`
            };
            rosterHistory.push(logEntry);
            localStorage.setItem('labTaskRosterHistory', JSON.stringify(rosterHistory));

            alert("Roster saved! The page will reload to apply changes.");
            location.reload();
        });
    }

    if (btnViewHistory) {
        btnViewHistory.addEventListener('click', () => {
            historyList.innerHTML = '';
            if (rosterHistory.length === 0) {
                historyList.innerHTML = '<p class="text-muted">No changes recorded yet.</p>';
            } else {
                [...rosterHistory].reverse().forEach(entry => {
                    const div = document.createElement('div');
                    div.className = 'history-item';
                    const date = new Date(entry.timestamp);
                    div.innerHTML = `
                        <div class="history-time">${date.toLocaleDateString()} ${date.toLocaleTimeString()}</div>
                        <div>${entry.details}</div>
                    `;
                    historyList.appendChild(div);
                });
            }
            historyModal.style.display = 'block';
        });
    }

    if (closeModal) {
        closeModal.addEventListener('click', () => {
            historyModal.style.display = 'none';
        });
        window.addEventListener('click', (e) => {
            if (e.target == historyModal) {
                historyModal.style.display = 'none';
            }
        });
    }

    function saveAndRender() {
        localStorage.setItem('labTaskState', JSON.stringify(state));
        localStorage.setItem('labTaskHistory', JSON.stringify(globalHistory));
        renderTable();
    }

    window.markDone = (taskIndex) => {
        const taskState = state[taskIndex];
        const task = TASKS[taskIndex];

        const currentPerson = task.roster[taskState.currentIndex];
        const extraPeople = taskState.extras.map(i => task.roster[i]);
        const allDoers = [currentPerson, ...extraPeople];

        const timestamp = new Date().toISOString();
        globalHistory.push({
            taskName: task.name,
            people: allDoers,
            timestamp: timestamp
        });

        taskState.extras = [];
        advanceCurrentPerson(taskIndex);
        saveAndRender();
    };

    window.removeSkip = (taskIndex, personName) => {
        const task = TASKS[taskIndex];
        const personIndex = task.roster.indexOf(personName);
        if (personIndex !== -1) {
            state[taskIndex].skips = state[taskIndex].skips.filter(i => i !== personIndex);
            saveAndRender();
        }
    };

    window.removeExtra = (taskIndex, personName) => {
        const task = TASKS[taskIndex];
        const personIndex = task.roster.indexOf(personName);
        if (personIndex !== -1) {
            state[taskIndex].extras = state[taskIndex].extras.filter(i => i !== personIndex);
            saveAndRender();
        }
    };

    function advanceCurrentPerson(taskIndex) {
        const taskState = state[taskIndex];
        const rosterLength = TASKS[taskIndex].roster.length;

        let nextIndex = (taskState.currentIndex + 1) % rosterLength;
        let attempts = 0;

        while (taskState.skips.includes(nextIndex) && attempts < rosterLength) {
            taskState.skips = taskState.skips.filter(i => i !== nextIndex);
            nextIndex = (nextIndex + 1) % rosterLength;
            attempts++;
        }

        taskState.currentIndex = nextIndex;
    }

    function renderTable() {
        statusTableBody.innerHTML = '';

        TASKS.forEach((task, index) => {
            const taskState = state[index];
            const row = document.createElement('tr');

            // Task Name (Clickable)
            const nameCell = document.createElement('td');
            const nameLink = document.createElement('a');
            nameLink.href = `task_history.html?task=${encodeURIComponent(task.name)}`;
            nameLink.textContent = task.name;
            nameLink.className = 'task-link';
            nameCell.appendChild(nameLink);
            row.appendChild(nameCell);

            const currentCell = document.createElement('td');
            currentCell.className = 'drop-zone drop-zone-blue';

            const currentPerson = task.roster[taskState.currentIndex];
            const mainBadge = document.createElement('span');
            mainBadge.className = 'badge-blue';
            mainBadge.textContent = currentPerson;
            currentCell.appendChild(mainBadge);

            taskState.extras.forEach(extraIndex => {
                const personName = task.roster[extraIndex];
                const extraBadge = document.createElement('span');
                extraBadge.className = 'badge-blue badge-extra';
                extraBadge.innerHTML = `${personName} <span class="remove-x" onclick="removeExtra(${index}, '${personName}')">×</span>`;
                currentCell.appendChild(extraBadge);
            });

            setupDropZone(currentCell, index, 'blue');
            row.appendChild(currentCell);

            const skippedCell = document.createElement('td');
            skippedCell.className = 'drop-zone drop-zone-red';

            if (taskState.skips.length > 0) {
                taskState.skips.forEach(skipIndex => {
                    const personName = task.roster[skipIndex];
                    const redBadge = document.createElement('span');
                    redBadge.className = 'badge-red';
                    redBadge.innerHTML = `${personName} <span class="remove-x" onclick="removeSkip(${index}, '${personName}')">×</span>`;
                    skippedCell.appendChild(redBadge);
                });
            } else {
                skippedCell.innerHTML = '<span class="text-muted">-</span>';
            }

            setupDropZone(skippedCell, index, 'red');
            row.appendChild(skippedCell);

            const actionCell = document.createElement('td');
            const doneBtn = document.createElement('button');
            doneBtn.className = 'btn-done';
            doneBtn.textContent = 'Mark Done';
            doneBtn.onclick = () => markDone(index);
            actionCell.appendChild(doneBtn);
            row.appendChild(actionCell);

            statusTableBody.appendChild(row);
        });
    }

    function setupDropZone(element, taskIndex, type) {
        element.addEventListener('dragover', (e) => {
            e.preventDefault();
            element.classList.add('drag-over');
            e.dataTransfer.dropEffect = 'copy';
        });

        element.addEventListener('dragleave', () => {
            element.classList.remove('drag-over');
        });

        element.addEventListener('drop', (e) => {
            e.preventDefault();
            element.classList.remove('drag-over');
            const personName = e.dataTransfer.getData('text/plain');

            handleDrop(taskIndex, personName, type);
        });
    }

    function handleDrop(taskIndex, personName, type) {
        const task = TASKS[taskIndex];
        let personIndex = task.roster.indexOf(personName);

        if (personIndex === -1) {
            alert(`"${personName}" is not in the roster for this task.`);
            return;
        }

        if (type === 'blue') {
            if (state[taskIndex].currentIndex === personIndex) {
                return;
            }
            if (!state[taskIndex].extras.includes(personIndex)) {
                state[taskIndex].extras.push(personIndex);
            }
            state[taskIndex].skips = state[taskIndex].skips.filter(i => i !== personIndex);
        } else if (type === 'red') {
            if (!state[taskIndex].skips.includes(personIndex)) {
                state[taskIndex].skips.push(personIndex);
            }
            state[taskIndex].extras = state[taskIndex].extras.filter(i => i !== personIndex);

            if (state[taskIndex].currentIndex === personIndex) {
                advanceCurrentPerson(taskIndex);
            }
        }

        saveAndRender();
    }

    renderTable();
});
