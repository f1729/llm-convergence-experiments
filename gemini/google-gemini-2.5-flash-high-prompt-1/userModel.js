const users = []; // In-memory user store for demonstration purposes

const findUserByUsername = (username) => {
    return users.find(user => user.username === username);
};

const findUserById = (id) => {
    return users.find(user => user.id === id);
};

const createUser = (username, hashedPassword) => {
    const newUser = {
        id: users.length + 1, // Simple ID generation
        username,
        password: hashedPassword
    };
    users.push(newUser);
    return newUser;
};

module.exports = {
    findUserByUsername,
    findUserById,
    createUser,
    users // Export users for testing/viewing purposes
};