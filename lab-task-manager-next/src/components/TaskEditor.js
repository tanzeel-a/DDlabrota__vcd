'use client';

import { useState, useEffect } from 'react';

export default function TaskEditor({ isOpen, onClose, onSave, onDelete, initialTask = null }) {
    const [name, setName] = useState('');
    const [rosterType, setRosterType] = useState('STANDARD');

    useEffect(() => {
        if (initialTask) {
            setName(initialTask.name);
            setRosterType(initialTask.rosterType || 'STANDARD');
        } else {
            setName('');
            setRosterType('STANDARD');
        }
    }, [initialTask, isOpen]);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave({ name, rosterType });
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="modal show">
            <div className="modal-content">
                <span className="close-modal" onClick={onClose}>&times;</span>
                <h2>{initialTask ? 'Edit Task' : 'Add New Task'}</h2>

                <form onSubmit={handleSubmit} className="task-form">
                    <div className="form-group">
                        <label>Task Name</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            placeholder="Enter task name"
                        />
                    </div>

                    <div className="form-group">
                        <label>Roster Type</label>
                        <select
                            value={rosterType}
                            onChange={(e) => setRosterType(e.target.value)}
                        >
                            <option value="STANDARD">Standard Team</option>
                            <option value="CLEANING">Cleaning Team</option>
                            <option value="TIP_FILLING">Tip Filling Team</option>
                        </select>
                    </div>

                    <div className="form-actions" style={{ justifyContent: 'space-between' }}>
                        {initialTask && (
                            <button
                                type="button"
                                className="btn"
                                style={{ backgroundColor: '#ffebee', color: '#b71c1c', border: '1px solid #b71c1c' }}
                                onClick={() => onDelete(initialTask.id)}
                            >
                                Delete Task
                            </button>
                        )}
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button type="button" className="btn btn-clear" onClick={onClose}>Cancel</button>
                            <button type="submit" className="btn btn-blue">Save Task</button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}
