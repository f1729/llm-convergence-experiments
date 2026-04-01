// In-memory user store (for demonstration purposes)
const users = [];

class User {
  constructor(id, username, password) {
    this.id = id;
    this.username = username;
    this.password = password;
  }

  static findByUsername(username) {
    return users.find((user) => user.username === username);
  }

  static findById(id) {
    return users.find((user) => user.id === id);
  }

  static save(user) {
    users.push(user);
  }
}

module.exports = User;
