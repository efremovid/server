import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import bodyParser from "body-parser";

const app = express();
app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(bodyParser.json());

const SECRET = "mysecretkey";

// ======== IN-MEMORY STORAGE ========
let users = [];
let tasks = [];

// ======== AUTH HELPERS ========
const generateToken = (id) => jwt.sign({ sub: id }, SECRET, { expiresIn: "1h" });

const authMiddleware = (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: "No token provided" });

  const token = auth.split(" ")[1];
  try {
    const payload = jwt.verify(token, SECRET);
    req.userId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
};

// ======== AUTH ROUTES ========

// Register
app.post("/register", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: "Missing email or password" });
  if (users.find(u => u.email === email)) return res.status(400).json({ error: "User already exists" });

  const id = users.length ? Math.max(...users.map(u => u.id)) + 1 : 1;
  const user = { id, ...req.body };
  users.push(user);

  const token = generateToken(id);
  const { password: _, ...userWithoutPassword } = user;
  res.json({ token, user: userWithoutPassword });
});

// Login
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const token = generateToken(user.id);
  const { password: _, ...userWithoutPassword } = user;
  res.json({ token, user: userWithoutPassword });
});

// ======== USER ROUTES ========

// Get profile (authenticated)
app.get("/profile", authMiddleware, (req, res) => {
  const user = users.find(u => u.id === req.userId);
  if (!user) return res.status(404).json({ error: "User not found" });

  const { password: _, ...userWithoutPassword } = user;
  res.json(userWithoutPassword);
});

// Get user by ID
app.get("/users/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const user = users.find(u => u.id === id);
  if (!user) return res.status(404).json({ error: "User not found" });

  const { password: _, ...userWithoutPassword } = user;
  res.json(userWithoutPassword);
});

// ======== TASK ROUTES ========

// Get all tasks or filter by userId
app.get("/tasks", (req, res) => {
  const { userId } = req.query;
  if (userId) {
    res.json(tasks.filter(t => t.userId == userId));
  } else {
    res.json(tasks);
  }
});

// Get task by ID
app.get("/tasks/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const task = tasks.find(t => t.id === id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  res.json(task);
});

// Create task (authenticated)
app.post("/tasks", authMiddleware, (req, res) => {
  const task = { ...req.body };
  if (!task.userId) task.userId = req.userId; // если не указан, ставим текущего юзера

  task.id = tasks.length ? Math.max(...tasks.map(t => t.id)) + 1 : 1;
  tasks.push(task);
  res.json(task);
});

// Update task fully (PUT)
app.put("/tasks/:id", authMiddleware, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const taskIndex = tasks.findIndex(t => t.id === id);
  if (taskIndex === -1) return res.status(404).json({ error: "Task not found" });

  if (tasks[taskIndex].userId !== req.userId) return res.status(403).json({ error: "Forbidden" });

  tasks[taskIndex] = { ...tasks[taskIndex], ...req.body };
  res.json(tasks[taskIndex]);
});

// Partial update task (PATCH)
app.patch("/tasks/:id", authMiddleware, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const taskIndex = tasks.findIndex(t => t.id === id);
  if (taskIndex === -1) return res.status(404).json({ error: "Task not found" });

  if (tasks[taskIndex].userId !== req.userId) return res.status(403).json({ error: "Forbidden" });

  tasks[taskIndex] = { ...tasks[taskIndex], ...req.body };
  res.json(tasks[taskIndex]);
});

// Delete task
app.delete("/tasks/:id", authMiddleware, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const taskIndex = tasks.findIndex(t => t.id === id);
  if (taskIndex === -1) return res.status(404).json({ error: "Task not found" });

  if (tasks[taskIndex].userId !== req.userId) return res.status(403).json({ error: "Forbidden" });

  const deleted = tasks.splice(taskIndex, 1);
  res.json(deleted[0]);
});

// ======== ROOT ROUTE ========
app.get("/", (req, res) => {
  res.json({ users: users.map(u => ({ ...u, password: undefined })), tasks });
});

// ======== START SERVER ========
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));