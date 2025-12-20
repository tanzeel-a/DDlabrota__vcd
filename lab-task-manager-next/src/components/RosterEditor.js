import { useState, useEffect } from 'react';

export default function RosterEditor({ currentRoster, onSave, onViewHistory }) {
    const [roster, setRoster] = useState([]);
    const [newName, setNewName] = useState('');

    useEffect(() => {
        if (currentRoster) {
            setRoster([...currentRoster]);
        }
    }, [currentRoster]);

    const handleAdd = (e) => {
        e.preventDefault();
        if (!newName.trim()) return;

        if (roster.includes(newName.trim())) {
            alert('This name is already in the roster.');
            return;
        }

        const updatedRoster = [...roster, newName.trim()];
        setRoster(updatedRoster);
        setNewName('');
        // Auto-save or wait for explicit save? 
        // User asked for "add some new team member", usually implies immediate or explicit save.
        // Keeping explicit save for consistency with "Save Roster" button, but updating local state.
    };

    const handleRemove = (nameToRemove) => {
        if (confirm(`Are you sure you want to remove "${nameToRemove}" from the roster? This action cannot be undone easily if history is not tracked.`)) {
            const updatedRoster = roster.filter(name => name !== nameToRemove);
            setRoster(updatedRoster);
        }
    };

    const handleSave = () => {
        if (roster.length === 0) {
            alert("Roster cannot be empty.");
            return;
        }
        onSave(roster);
    };

    return (
        <div className="roster-editor-section">
            <h3>Roster Configuration</h3>
            <p>Manage the Standard Team list below. Changes will be saved to history.</p>

            <div className="roster-list-container">
                {roster.map((person, index) => (
                    <div key={index} className="roster-item">
                        <span>{person}</span>
                        <button
                            className="btn-remove-member"
                            onClick={() => handleRemove(person)}
                            title="Remove member"
                        >
                            &times;
                        </button>
                    </div>
                ))}
            </div>

            <form onSubmit={handleAdd} className="add-member-form">
                <input
                    type="text"
                    placeholder="Add new member..."
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="input-add-member"
                />
                <button type="submit" className="btn btn-blue btn-sm">Add</button>
            </form>

            <div className="editor-controls">
                <button id="btn-save-roster" className="btn btn-blue" onClick={handleSave}>Save Changes</button>
                <button id="btn-view-history" className="btn btn-clear" onClick={onViewHistory}>View Change Log</button>
            </div>
        </div>
    );
}
