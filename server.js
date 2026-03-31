import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import bodyParser from "body-parser";

const app = express();
app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(bodyParser.json());

const SECRET = "mysecretkey";

let users = [];
let tasks = [];

// ======== HELPERS ========
const generateToken = (id) => jwt.sign({ sub: id }, SECRET, { expiresIn: "24h" });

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

// ======== AUTH ========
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

app.post("/login", (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const token = generateToken(user.id);
  const { password: _, ...userWithoutPassword } = user;
  res.json({ token, user: userWithoutPassword });
});

// ======== PROFILE ========
app.get("/profile", authMiddleware, (req, res) => {
  const user = users.find(u => u.id === req.userId);
  if (!user) return res.status(404).json({ error: "User not found" });
  const { password: _, ...userWithoutPassword } = user;
  res.json(userWithoutPassword);
});

// ======== USERS ========
app.get("/users/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const user = users.find(u => u.id === id);
  if (!user) return res.status(404).json({ error: "User not found" });
  const { password: _, ...userWithoutPassword } = user;
  res.json(userWithoutPassword);
});

// ======== TASKS ========
const STATUSES = ["отправлено", "в работе", "отклонено", "выполнено"];

app.post("/tasks", authMiddleware, (req, res) => {
  const task = { ...req.body };
  if (!task.userId) task.userId = req.userId;

  task.id = tasks.length ? Math.max(...tasks.map(t => t.id)) + 1 : 1;
  task.createdAt = new Date().toISOString();
  task.status = STATUSES.includes(task.status) ? task.status : "отправлено";
  tasks.push(task);
  res.json(task);
});

app.get("/tasks", (req, res) => {
  let result = [...tasks];

  const { userId, organizationName, fio, dateFrom, dateTo, page = 1, limit = 10 } = req.query;

  if (userId) result = result.filter(t => t.userId == userId);

  if (organizationName) {
    result = result.filter(t => {
      const user = users.find(u => u.id === t.userId);
      return user?.organizationName?.toLowerCase().includes(organizationName.toLowerCase());
    });
  }

  if (fio) {
    result = result.filter(t => {
      const user = users.find(u => u.id === t.userId);
      if (!user) return false;
      const fullName = `${user.name} ${user.surname}`.toLowerCase();
      return fullName.includes(fio.toLowerCase());
    });
  }

  if (dateFrom) result = result.filter(t => new Date(t.createdAt) >= new Date(dateFrom));
  if (dateTo) result = result.filter(t => new Date(t.createdAt) <= new Date(dateTo));

  const pageNum = parseInt(page, 10);
  const lim = parseInt(limit, 10);
  const start = (pageNum - 1) * lim;
  const end = start + lim;
  const paginated = result.slice(start, end);

  res.json({
    total: result.length,
    page: pageNum,
    limit: lim,
    tasks: paginated
  });
});

app.get("/tasks/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const task = tasks.find(t => t.id === id);
  if (!task) return res.status(404).json({ error: "Task not found" });
  res.json(task);
});

app.put("/tasks/:id", authMiddleware, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return res.status(404).json({ error: "Task not found" });
  if (tasks[idx].userId !== req.userId) return res.status(403).json({ error: "Forbidden" });

  const updated = { ...tasks[idx], ...req.body };
  if (updated.status && !STATUSES.includes(updated.status)) updated.status = "отправлено";

  tasks[idx] = updated;
  res.json(tasks[idx]);
});

app.patch("/tasks/:id", authMiddleware, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return res.status(404).json({ error: "Task not found" });
  if (tasks[idx].userId !== req.userId) return res.status(403).json({ error: "Forbidden" });

  const updated = { ...tasks[idx], ...req.body };
  if (updated.status && !STATUSES.includes(updated.status)) updated.status = "отправлено";

  tasks[idx] = updated;
  res.json(tasks[idx]);
});

app.delete("/tasks/:id", authMiddleware, (req, res) => {
  const id = parseInt(req.params.id, 10);
  const idx = tasks.findIndex(t => t.id === id);
  if (idx === -1) return res.status(404).json({ error: "Task not found" });
  if (tasks[idx].userId !== req.userId) return res.status(403).json({ error: "Forbidden" });

  const deleted = tasks.splice(idx, 1);
  res.json(deleted[0]);
});

// ======== ROOT ========
app.get("/", (req, res) => {
  let profile = null;
  const auth = req.headers.authorization;
  if (auth) {
    try {
      const token = auth.split(" ")[1];
      const payload = jwt.verify(token, SECRET);
      const user = users.find(u => u.id === payload.sub);
      if (user) {
        const { password: _, ...userWithoutPassword } = user;
        profile = userWithoutPassword;
      }
    } catch {}
  }

  res.json({
    users: users.map(u => ({ ...u, password: undefined })),
    tasks,
    profile
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));