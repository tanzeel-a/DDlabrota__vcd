import { supabase, isSupabaseConfigured } from './supabaseClient';

const LOCAL_STORAGE_KEYS = {
    STATE: 'labTaskState',
    HISTORY: 'labTaskHistory',
    CUSTOM_ROSTER: 'labTaskCustomRoster',
    ROSTER_HISTORY: 'labTaskRosterHistory'
};

export const StorageService = {
    async getState() {
        if (isSupabaseConfigured()) {
            const { data, error } = await supabase.from('task_states').select('*');
            if (error) {
                console.error('Error fetching state from Supabase:', error);
                return null;
            }
            // Convert array to object keyed by ID
            const state = {};
            data.forEach(item => {
                state[item.id] = {
                    currentIndex: item.current_index,
                    skips: item.skips,
                    extras: item.extras
                };
            });
            return Object.keys(state).length > 0 ? state : null;
        } else {
            return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.STATE));
        }
    },

    async saveState(state) {
        if (isSupabaseConfigured()) {
            const updates = Object.keys(state).map(id => ({
                id: parseInt(id),
                current_index: state[id].currentIndex,
                skips: state[id].skips,
                extras: state[id].extras,
                updated_at: new Date().toISOString()
            }));

            const { error } = await supabase.from('task_states').upsert(updates);
            if (error) console.error('Error saving state to Supabase:', error);
        } else {
            localStorage.setItem(LOCAL_STORAGE_KEYS.STATE, JSON.stringify(state));
        }
    },

    async getHistory() {
        if (isSupabaseConfigured()) {
            const { data, error } = await supabase
                .from('task_history')
                .select('*')
                .order('timestamp', { ascending: false });

            if (error) {
                console.error('Error fetching history:', error);
                return [];
            }
            return data.map(item => ({
                taskName: item.task_name,
                people: item.people,
                timestamp: item.timestamp
            }));
        } else {
            return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.HISTORY)) || [];
        }
    },

    async addHistoryEntry(entry) {
        if (isSupabaseConfigured()) {
            const { error } = await supabase.from('task_history').insert({
                task_name: entry.taskName,
                people: entry.people,
                timestamp: entry.timestamp
            });
            if (error) console.error('Error adding history:', error);
        } else {
            const history = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.HISTORY)) || [];
            history.push(entry);
            localStorage.setItem(LOCAL_STORAGE_KEYS.HISTORY, JSON.stringify(history));
        }
    },

    async getCustomRoster() {
        if (isSupabaseConfigured()) {
            const { data, error } = await supabase
                .from('roster_settings')
                .select('value')
                .eq('key', 'custom_roster')
                .single();

            if (error && error.code !== 'PGRST116') { // Ignore not found error
                console.error('Error fetching roster:', error);
            }
            return data ? data.value : null;
        } else {
            return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.CUSTOM_ROSTER));
        }
    },

    async saveCustomRoster(roster) {
        if (isSupabaseConfigured()) {
            const { error } = await supabase.from('roster_settings').upsert({
                key: 'custom_roster',
                value: roster,
                updated_at: new Date().toISOString()
            });
            if (error) console.error('Error saving roster:', error);
        } else {
            localStorage.setItem(LOCAL_STORAGE_KEYS.CUSTOM_ROSTER, JSON.stringify(roster));
        }
    },

    async getRosterHistory() {
        if (isSupabaseConfigured()) {
            const { data, error } = await supabase
                .from('roster_history')
                .select('*')
                .order('timestamp', { ascending: false });

            if (error) {
                console.error('Error fetching roster history:', error);
                return [];
            }
            return data;
        } else {
            return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.ROSTER_HISTORY)) || [];
        }
    },

    async addRosterHistoryEntry(entry) {
        if (isSupabaseConfigured()) {
            const { error } = await supabase.from('roster_history').insert({
                details: entry.details,
                timestamp: entry.timestamp
            });
            if (error) console.error('Error adding roster history:', error);
        } else {
            const history = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.ROSTER_HISTORY)) || [];
            history.push(entry);
            localStorage.setItem(LOCAL_STORAGE_KEYS.ROSTER_HISTORY, JSON.stringify(history));
        }
    },

    async resetHistory(keepCount = 3) {
        if (isSupabaseConfigured()) {
            // 1. Get all history ordered by timestamp desc
            const { data: allHistory, error: fetchError } = await supabase
                .from('task_history')
                .select('id')
                .order('timestamp', { ascending: false });

            if (fetchError) {
                console.error('Error fetching history for reset:', fetchError);
                return;
            }

            if (allHistory.length <= keepCount) return;

            // 2. Identify IDs to delete (everything after the first keepCount items)
            const idsToDelete = allHistory.slice(keepCount).map(item => item.id);

            // 3. Delete them
            const { error: deleteError } = await supabase
                .from('task_history')
                .delete()
                .in('id', idsToDelete);

            if (deleteError) {
                console.error('Error deleting old history:', deleteError);
            }
        } else {
            const history = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.HISTORY)) || [];
            if (history.length > keepCount) {
                // Keep only the last keepCount items (assuming they are appended in order)
                // If history is stored chronologically [oldest, ..., newest], we want the last 3.
                const newHistory = history.slice(-keepCount);
                localStorage.setItem(LOCAL_STORAGE_KEYS.HISTORY, JSON.stringify(newHistory));
            }
        }
    },

    // Task Management Methods
    async getTasks() {
        if (isSupabaseConfigured()) {
            const { data, error } = await supabase
                .from('tasks')
                .select('*')
                .order('id', { ascending: true });

            if (error) {
                console.error('Error fetching tasks:', error);
                return null;
            }
            return data;
        }
        return null; // Fallback to hardcoded data if offline/no supabase
    },

    async addTask(task) {
        if (isSupabaseConfigured()) {
            const { data, error } = await supabase
                .from('tasks')
                .insert({
                    name: task.name,
                    roster_type: task.rosterType
                })
                .select()
                .single();

            if (error) {
                console.error('Error adding task:', error);
                return null;
            }
            return data;
        }
        return null;
    },

    async updateTask(id, updates) {
        if (isSupabaseConfigured()) {
            const { error } = await supabase
                .from('tasks')
                .update(updates)
                .eq('id', id);

            if (error) {
                console.error('Error updating task:', error);
                return false;
            }
            return true;
        }
        return false;
    },

    async deleteTask(id) {
        if (isSupabaseConfigured()) {
            const { error } = await supabase
                .from('tasks')
                .delete()
                .eq('id', id);

            if (error) {
                console.error('Error deleting task:', error);
                return false;
            }
            return true;
        }
        return false;
    },

    // Real-time subscription methods
    subscribeToStateChanges(callback) {
        if (!isSupabaseConfigured()) return null;

        const subscription = supabase
            .channel('task_states_changes')
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'task_states' },
                (payload) => {
                    callback(payload);
                }
            )
            .subscribe();

        return subscription;
    },

    subscribeToHistoryChanges(callback) {
        if (!isSupabaseConfigured()) return null;

        const subscription = supabase
            .channel('task_history_changes')
            .on('postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'task_history' },
                (payload) => {
                    callback(payload);
                }
            )
            .subscribe();

        return subscription;
    },

    subscribeToRosterChanges(callback) {
        if (!isSupabaseConfigured()) return null;

        const subscription = supabase
            .channel('roster_changes')
            .on('postgres_changes',
                { event: '*', schema: 'public', table: 'roster_settings' },
                (payload) => {
                    callback(payload);
                }
            )
            .subscribe();

        return subscription;
    },

    subscribeToRosterHistoryChanges(callback) {
        if (!isSupabaseConfigured()) return null;

        const subscription = supabase
            .channel('roster_history_changes')
            .on('postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'roster_history' },
                (payload) => {
                    callback(payload);
                }
            )
            .subscribe();

        return subscription;
    },

    unsubscribe(subscription) {
        if (subscription) {
            supabase.removeChannel(subscription);
        }
    }
};
