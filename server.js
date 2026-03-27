import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import bodyParser from "body-parser";

const app = express();
app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(bodyParser.json());

const SECRET = "mysecretkey"; // меняй на сложный для продакшн

// Временное хранение данных
let users = [
  { id: 1, email: "ivan@mail.com", password: "123456", name: "Ivan" }
];
let tasks = [
  {
    id: 1,
    userId: 1,
    organizationName: "ООО СтройГеоПроект",
    responsiblePerson: "Иванов Петр Сергеевич",
    responsiblePhone: "+7 (903) 111-22-33",
    workType: "Топографическая съемка",
    workAddress: "Московская обл., г. Химки, ул. Строителей, д. 15",
    date: "2024-12-15",
    time: "10:00",
    status: "pending",
    statusName: "Ожидает подтверждения",
    comments: "Подъезд со стороны улицы Строителей",
    createdAt: "2024-12-10T09:30:00Z"
  }
];

// ======== AUTH ========

// Register
app.post("/register", (req, res) => {
  const { email, password, name } = req.body;
  if (users.find(u => u.email === email))
    return res.status(400).json({ error: "User already exists" });

  const id = users.length ? Math.max(...users.map(u => u.id)) + 1 : 1;
  const user = { id, email, password, name };
  users.push(user);

  const token = jwt.sign({ sub: id }, SECRET, { expiresIn: "1h" });
  res.json({ token, user: { id, email, name } });
});

// Login
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign({ sub: user.id }, SECRET, { expiresIn: "1h" });
  res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
});

// ======== PROFILE ========
app.get("/profile", (req, res) => {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: "No token provided" });

  const token = auth.split(" ")[1];
  try {
    const payload = jwt.verify(token, SECRET);
    const user = users.find(u => u.id === payload.sub);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ id: user.id, email: user.email, name: user.name });
  } catch (e) {
    res.status(401).json({ error: "Invalid token" });
  }
});

// ======== TASKS ========
app.get("/tasks", (req, res) => {
  const userId = req.query.userId;
  if (userId) {
    res.json(tasks.filter(t => t.userId == userId));
  } else {
    res.json(tasks);
  }
});

app.post("/tasks", (req, res) => {
  const task = req.body;
  task.id = tasks.length ? Math.max(...tasks.map(t => t.id)) + 1 : 1;
  tasks.push(task);
  res.json(task);
});

// ======== START SERVER ========
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));