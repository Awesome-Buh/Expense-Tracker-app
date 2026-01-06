const { pool } = require("../database");

class Transaction {
    // Create new transaction
    static async create(transactionData) {
        const {
            user_id,
            category_id,
            amount,
            description,
            type,
            date,
            payment_method,
            notes
        } = transactionData;

        console.log('💾 Creating transaction with data:', transactionData);

        try {
            const [result] = await pool.execute(
                `INSERT INTO transactions (user_id, category_id, amount, description, type, date, payment_method, notes)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    user_id,
                    category_id || null,
                    amount || null,
                    description || null,
                    type || 'income',
                    date || new Date().toISOString().split("T")[0],
                    payment_method || null,
                    notes || null
                ]
            );

            return this.findById(result.insertId);
        } catch (error) {
            console.error('❌ Error creating transaction:', error);
            throw error;
        }
    }

    // Find by ID
    static async findById(id) {
        const [rows] = await pool.execute(
            `SELECT t.*, c.name as category_name, c.color as category_color
             FROM transactions t
             LEFT JOIN categories c ON t.category_id = c.id
             WHERE t.id = ?`,
            [id]
        );
        return rows[0] || null;
    }

    // Get all transactions for user
    static async findByUserId(userId, filters = {}) {
        // Coerce and validate userId
        const uid = parseInt(userId, 10);
        if (isNaN(uid) || uid <= 0) {
            throw new Error(`Invalid userId: ${userId}`);
        }

        const params = [];
        let query = `SELECT t.*, c.name as category_name, c.color as category_color, c.icon as category_icon 
                     FROM transactions t 
                     LEFT JOIN categories c ON t.category_id = c.id 
                     WHERE t.user_id = ?`;

        params.push(uid);

        // Apply filters
        if (filters.type) {
            const typeVal = String(filters.type).toLowerCase().trim();
            if (typeVal === 'income' || typeVal === 'expense') {
                query += ` AND t.type = ?`;
                params.push(typeVal);
            }
        }

        if (filters.category_id) {
            const catId = parseInt(filters.category_id, 10);
            if (!isNaN(catId) && catId > 0) {
                query += ` AND t.category_id = ?`;
                params.push(catId);
            }
        }

        if (filters.startDate) {
            const sd = String(filters.startDate).trim();
            if (sd && /^\d{4}-\d{2}-\d{2}$/.test(sd)) {
                query += ` AND t.date >= ?`;
                params.push(sd);
            }
        }

        if (filters.endDate) {
            const ed = String(filters.endDate).trim();
            if (ed && /^\d{4}-\d{2}-\d{2}$/.test(ed)) {
                query += ` AND t.date <= ?`;
                params.push(ed);
            }
        }

        // Sorting
        query += ` ORDER BY t.date DESC, t.created_at DESC`;

        // Limit/Offset for pagination (LIMIT and OFFSET must be integers, not parameters)
        if (filters.limit !== undefined && filters.limit !== null && filters.limit !== '') {
            const lim = parseInt(filters.limit, 10);
            if (!isNaN(lim) && lim > 0) {
                query += ` LIMIT ${lim}`;
            }
        }

        if (filters.offset !== undefined && filters.offset !== null && filters.offset !== '') {
            const off = parseInt(filters.offset, 10);
            if (!isNaN(off) && off >= 0) {
                query += ` OFFSET ${off}`;
            }
        }

        console.log('🔍 Executing query:', query);
        console.log('🔍 With params:', params);

        try {
            const [rows] = await pool.execute(query, params);
            return rows;
        } catch (error) {
            console.error('❌ Database error in findByUserId:', error);
            throw error;
        }
    }

    // Update transaction
    static async update(id, updates) {
        const { category_id, amount, description, type, date } = updates;
        const fields = [];
        const values = [];

        if (category_id !== undefined) {
            fields.push("category_id = ?");
            values.push(category_id);
        }

        if (amount !== undefined) {
            fields.push("amount = ?");
            values.push(amount);
        }

        if (description !== undefined) {
            fields.push("description = ?");
            values.push(description);
        }

        if (type !== undefined) {
            fields.push("type = ?");
            values.push(type);
        }

        if (date !== undefined) {
            fields.push("date = ?");
            values.push(date);
        }

        if (fields.length === 0) {
            return this.findById(id);
        }

        values.push(id);

        await pool.execute(
            `UPDATE transactions SET ${fields.join(", ")} WHERE id = ?`,
            values
        );

        return this.findById(id);
    }

    // Delete transaction
    static async delete(id, userId) {
        const [result] = await pool.execute(
            "DELETE FROM transactions WHERE id = ? AND user_id = ?",
            [id, userId]
        );
        return result.affectedRows > 0;
    }

    // Get transaction statistics
    static async getStats(userId, startDate, endDate) {
        try {
            const [rows] = await pool.execute(
                `SELECT
                    COUNT(*) as total_transactions,
                    SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
                    SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expense,
                    (SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) -
                     SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END)) as net_balance
                 FROM transactions
                 WHERE user_id = ? AND date BETWEEN ? AND ?`,
                [userId, startDate, endDate]
            );

            return rows[0] || {
                total_transactions: 0,
                total_income: 0,
                total_expense: 0,
                net_balance: 0,
            };
        } catch (error) {
            console.error('❌ Error in getStats:', error);
            return {
                total_transactions: 0,
                total_income: 0,
                total_expense: 0,
                net_balance: 0,
            };
        }
    }

    // Get category-wise spending
    static async getCategoryStats(userId, startDate, endDate) {
        try {
            const [rows] = await pool.execute(
                `SELECT
                    c.name as category_name,
                    c.color as category_color,
                    c.icon as category_icon,
                    COUNT(t.id) as transaction_count,
                    SUM(t.amount) as total_amount
                 FROM categories c
                 LEFT JOIN transactions t ON c.id = t.category_id
                    AND t.user_id = ?
                    AND t.type = 'expense'
                    AND t.date BETWEEN ? AND ?
                 WHERE c.user_id = ? OR c.user_id = 0
                 GROUP BY c.id
                 ORDER BY total_amount DESC`,
                [userId, startDate, endDate, userId]
            );
            return rows;
        } catch (error) {
            console.error('❌ Error in getCategoryStats:', error);
            return [];
        }
    }
}

module.exports = Transaction;
