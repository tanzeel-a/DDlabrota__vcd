'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import TaskTable from '@/components/TaskTable';
import RosterEditor from '@/components/RosterEditor';
import HistoryModal from '@/components/HistoryModal';
import Footer from '@/components/Footer';
import TaskEditor from '@/components/TaskEditor';
import { STANDARD_TEAM, INITIAL_STATE_CONFIG, TIP_FILLING_TEAM, CLEANING_TEAM, TASKS as STATIC_TASKS } from '@/utils/data';
import { StorageService } from '@/utils/storage';

export default function Home() {
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [tasks, setTasks] = useState([]);
    const [state, setState] = useState({});
    const [globalHistory, setGlobalHistory] = useState([]);
    const [customRoster, setCustomRoster] = useState(null);
    const [rosterHistory, setRosterHistory] = useState([]);
    const [historyModalOpen, setHistoryModalOpen] = useState(false);
    const [taskEditorOpen, setTaskEditorOpen] = useState(false);
    const [editingTask, setEditingTask] = useState(null);
    const [isLoaded, setIsLoaded] = useState(false);

    // Load state from Supabase/localStorage
    useEffect(() => {
        const loadState = async () => {
            const [fetchedTasks, storedState, storedHistory, storedCustomRoster, storedRosterHistory] = await Promise.all([
                StorageService.getTasks(),
                StorageService.getState(),
                StorageService.getHistory(),
                StorageService.getCustomRoster(),
                StorageService.getRosterHistory()
            ]);

            // Use fetched tasks or fallback to static
            const currentTasks = fetchedTasks && fetchedTasks.length > 0 ? fetchedTasks : STATIC_TASKS.map((t, i) => ({ ...t, id: i }));
            setTasks(currentTasks);

            setGlobalHistory(storedHistory || []);
            setCustomRoster(storedCustomRoster);
            setRosterHistory(storedRosterHistory || []);

            if (!storedState) {
                const newState = {};
                currentTasks.forEach((task, index) => {
                    // Apply custom roster logic if needed
                    let currentTaskRoster = getRosterForType(task.roster_type || 'STANDARD', storedCustomRoster);

                    // Legacy support for static tasks roster property
                    if (!task.roster_type && task.roster) {
                        currentTaskRoster = task.roster;
                    }

                    const config = INITIAL_STATE_CONFIG[index];
                    if (config) {
                        const currentIndex = currentTaskRoster.indexOf(config.current);
                        const skipIndices = config.skips.map(name => currentTaskRoster.indexOf(name)).filter(i => i !== -1);

                        newState[index] = {
                            currentIndex: currentIndex !== -1 ? currentIndex : 0,
                            skips: skipIndices,
                            extras: []
                        };
                    } else {
                        newState[index] = {
                            currentIndex: 0,
                            skips: [],
                            extras: []
                        };
                    }
                });
                setState(newState);
                await StorageService.saveState(newState);
            } else {
                setState(storedState);
            }
            setIsLoaded(true);
        };

        loadState();
    }, []);

    // Real-time sync: Subscribe to changes from other devices
    useEffect(() => {
        if (!isLoaded) return;

        // Subscribe to state changes
        const stateSubscription = StorageService.subscribeToStateChanges(async () => {
            const newState = await StorageService.getState();
            if (newState) setState(newState);
        });

        // Subscribe to history changes
        const historySubscription = StorageService.subscribeToHistoryChanges(async () => {
            const newHistory = await StorageService.getHistory();
            setGlobalHistory(newHistory || []);
        });

        // Subscribe to roster changes
        const rosterSubscription = StorageService.subscribeToRosterChanges(async () => {
            const newRoster = await StorageService.getCustomRoster();
            if (newRoster !== customRoster) {
                window.location.reload();
            }
        });

        // Subscribe to roster history changes
        const rosterHistorySubscription = StorageService.subscribeToRosterHistoryChanges(async () => {
            const newRosterHistory = await StorageService.getRosterHistory();
            setRosterHistory(newRosterHistory || []);
        });

        return () => {
            StorageService.unsubscribe(stateSubscription);
            StorageService.unsubscribe(historySubscription);
            StorageService.unsubscribe(rosterSubscription);
            StorageService.unsubscribe(rosterHistorySubscription);
        };
    }, [isLoaded, customRoster]);


    // Save state helper
    const saveState = async (newState, newHistoryEntry) => {
        setState(newState);
        await StorageService.saveState(newState);

        if (newHistoryEntry) {
            const updatedHistory = [...globalHistory, newHistoryEntry];
            setGlobalHistory(updatedHistory);
            await StorageService.addHistoryEntry(newHistoryEntry);
        }
    };

    const getRosterForType = (type, customRoster) => {
        if (type === 'CLEANING') return CLEANING_TEAM;
        if (type === 'TIP_FILLING') return TIP_FILLING_TEAM;

        // STANDARD
        if (customRoster) return customRoster;
        return STANDARD_TEAM;
    };

    // Prepare tasks with correct roster
    const tasksWithRoster = tasks.map(task => ({
        ...task,
        roster: getRosterForType(task.roster_type, customRoster)
    }));

    // Sidebar Logic
    const teamList = (() => {
        const allPeopleSet = new Set();
        tasksWithRoster.forEach(task => {
            task.roster.forEach(p => allPeopleSet.add(p));
        });
        return Array.from(allPeopleSet).sort();
    })();

    const handleDrop = (taskIndex, personName, type) => {
        const task = tasksWithRoster[taskIndex];
        const personIndex = task.roster.indexOf(personName);

        if (personIndex === -1) {
            alert(`"${personName}" is not in the roster for this task.`);
            return;
        }

        const newState = { ...state };
        // Ensure task state exists (for new tasks)
        if (!newState[taskIndex]) {
            newState[taskIndex] = { currentIndex: 0, skips: [], extras: [] };
        }
        const taskState = { ...newState[taskIndex] };

        if (type === 'blue') {
            if (taskState.currentIndex === personIndex) return;
            if (!taskState.extras.includes(personIndex)) {
                taskState.extras = [...taskState.extras, personIndex];
            }
            taskState.skips = taskState.skips.filter(i => i !== personIndex);
        } else if (type === 'red') {
            // Safety Check for Sequence Change
            if (!confirm(`Are you sure you want to skip "${personName}"? This will change the sequence.`)) {
                return;
            }

            if (!taskState.skips.includes(personIndex)) {
                taskState.skips = [...taskState.skips, personIndex];
            }
            taskState.extras = taskState.extras.filter(i => i !== personIndex);

            if (taskState.currentIndex === personIndex) {
                // Advance logic
                const rosterLength = task.roster.length;
                let nextIndex = (taskState.currentIndex + 1) % rosterLength;
                let attempts = 0;

                let tempSkips = [...taskState.skips];

                while (tempSkips.includes(nextIndex) && attempts < rosterLength) {
                    tempSkips = tempSkips.filter(i => i !== nextIndex);
                    nextIndex = (nextIndex + 1) % rosterLength;
                    attempts++;
                }
                taskState.skips = tempSkips;
                taskState.currentIndex = nextIndex;
            }
        }

        newState[taskIndex] = taskState;
        saveState(newState);
    };

    const advanceCurrentPerson = (taskIndex, currentState) => {
        // Ensure task state exists
        if (!currentState[taskIndex]) {
            currentState[taskIndex] = { currentIndex: 0, skips: [], extras: [] };
        }
        const taskState = { ...currentState[taskIndex] };
        const rosterLength = tasksWithRoster[taskIndex].roster.length;

        let nextIndex = (taskState.currentIndex + 1) % rosterLength;
        let attempts = 0;

        while (taskState.skips.includes(nextIndex) && attempts < rosterLength) {
            taskState.skips = taskState.skips.filter(i => i !== nextIndex);
            nextIndex = (nextIndex + 1) % rosterLength;
            attempts++;
        }

        taskState.currentIndex = nextIndex;
        return taskState;
    };

    const handleMarkDone = (taskIndex) => {
        const task = tasksWithRoster[taskIndex];
        const taskState = state[taskIndex] || { currentIndex: 0, skips: [], extras: [] };

        const currentPerson = task.roster[taskState.currentIndex];
        const extraPeople = taskState.extras.map(i => task.roster[i]);
        const allDoers = [currentPerson, ...extraPeople];

        const timestamp = new Date().toISOString();
        const newHistoryEntry = {
            taskName: task.name,
            people: allDoers,
            timestamp: timestamp
        };

        let newState = { ...state };
        let newTaskState = advanceCurrentPerson(taskIndex, newState);
        newTaskState.extras = []; // Clear extras

        newState[taskIndex] = newTaskState;
        saveState(newState, newHistoryEntry);
    };

    const handleRemoveSkip = (taskIndex, personName) => {
        const task = tasksWithRoster[taskIndex];
        const personIndex = task.roster.indexOf(personName);
        if (personIndex !== -1) {
            const newState = { ...state };
            newState[taskIndex].skips = newState[taskIndex].skips.filter(i => i !== personIndex);
            saveState(newState);
        }
    };

    const handleRemoveExtra = (taskIndex, personName) => {
        // Safety Check for Removing Extra
        if (!confirm(`Are you sure you want to remove "${personName}" from the extras list?`)) {
            return;
        }

        const task = tasksWithRoster[taskIndex];
        const personIndex = task.roster.indexOf(personName);
        if (personIndex !== -1) {
            const newState = { ...state };
            newState[taskIndex].extras = newState[taskIndex].extras.filter(i => i !== personIndex);
            saveState(newState);
        }
    };

    const handleSaveRoster = async (newRoster) => {
        await StorageService.saveCustomRoster(newRoster);

        const logEntry = {
            timestamp: new Date().toISOString(),
            details: `Roster updated. New count: ${newRoster.length}. Names: ${newRoster.join(', ')}`
        };

        await StorageService.addRosterHistoryEntry(logEntry);

        const newRosterHistory = [...rosterHistory, logEntry];
        setRosterHistory(newRosterHistory);

        alert("Roster saved! The page will reload to apply changes.");
        window.location.reload();
    };

    const handleSaveTask = async (taskData) => {
        if (editingTask) {
            // Update existing
            const success = await StorageService.updateTask(editingTask.id, taskData);
            if (success) {
                alert('Task updated!');
                window.location.reload();
            }
        } else {
            // Add new
            const newTask = await StorageService.addTask(taskData);
            if (newTask) {
                alert('Task added!');
                window.location.reload();
            }
        }
    };

    const handleDeleteTask = async (taskId) => {
        if (confirm('Are you sure you want to delete this task? This action cannot be undone.')) {
            const success = await StorageService.deleteTask(taskId);
            if (success) {
                alert('Task deleted!');
                window.location.reload();
            } else {
                alert('Failed to delete task.');
            }
        }
    };

    if (!isLoaded) return <div>Loading...</div>;

    return (
        <div className="app-container">
            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                teamList={teamList}
            />

            {/* Mobile Overlay */}
            <div
                className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
                onClick={() => setSidebarOpen(false)}
            />

            <main id="main-content" className="main-content">
                <header>
                    <div className="main-header-row">
                        {!sidebarOpen && (
                            <button
                                id="btn-show-sidebar"
                                className="btn btn-clear"
                                onClick={() => setSidebarOpen(true)}
                            >
                                Show Roster
                            </button>
                        )}
                        <h1>Lab Task Manager</h1>
                    </div>
                    <p>Drag and drop people to assign or skip.</p>
                </header>

                <div className="controls-row">
                    <button
                        className="btn-icon-text"
                        onClick={() => {
                            setEditingTask(null);
                            setTaskEditorOpen(true);
                        }}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="12" y1="5" x2="12" y2="19"></line>
                            <line x1="5" y1="12" x2="19" y2="12"></line>
                        </svg>
                        Add Task
                    </button>
                </div>

                <div className="status-section">
                    <TaskTable
                        tasks={tasksWithRoster}
                        state={state}
                        onDrop={handleDrop}
                        onRemoveSkip={handleRemoveSkip}
                        onRemoveExtra={handleRemoveExtra}
                        onMarkDone={handleMarkDone}
                    />
                </div>

                <RosterEditor
                    currentRoster={customRoster || STANDARD_TEAM}
                    onSave={handleSaveRoster}
                    onViewHistory={() => setHistoryModalOpen(true)}
                />
            </main>

            <Footer />

            <HistoryModal
                isOpen={historyModalOpen}
                onClose={() => setHistoryModalOpen(false)}
                history={rosterHistory}
            />

            <TaskEditor
                isOpen={taskEditorOpen}
                onClose={() => setTaskEditorOpen(false)}
                onSave={handleSaveTask}
                onDelete={handleDeleteTask}
                initialTask={editingTask}
            />
        </div>
    );
}
