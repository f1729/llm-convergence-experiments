const bcrypt = require('bcryptjs');

const users = []; // In-memory user store

class User {
    constructor(username, email, password) {
        this.id = users.length + 1;
        this.username = username;
        this.email = email;
        this.password = password;
    }

    static async create(username, email, password) {
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User(username, email, hashedPassword);
        users.push(newUser);
        return newUser;
    }

    static findByEmail(email) {
        return users.find(user => user.email === email);
    }

    static findById(id) {
        return users.find(user => user.id === id);
    }

    async comparePassword(candidatePassword) {
        return await bcrypt.compare(candidatePassword, this.password);
    }
}

module.exports = User;