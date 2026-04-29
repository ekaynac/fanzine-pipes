# 🚀 Quick Start Guide - Mevzular FMS

## Get Testing in 5 Minutes!

---

## Step 1: Environment Setup (1 minute)

```bash
# Create backend .env file
cd packages/backend
cp .env.example .env

# Edit .env file - update these values:
# DB_HOST=localhost
# DB_PORT=3312
# DB_NAME=mevzular_fms
# DB_USER=mevzular
# DB_PASSWORD=mevzular123
# JWT_SECRET=your-super-secure-secret-at-least-32-characters-long-change-this
```

**Important:** Generate a secure JWT_SECRET:
```bash
# Use this command to generate a random secret:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Step 2: Database Setup (2 minutes)

**Ensure MySQL is running on port 3312**

```bash
# Check MySQL is running
# (Install MySQL if needed: https://dev.mysql.com/downloads/mysql/)

# Connect to MySQL
mysql -u root -p -P 3312

# Create database and user
CREATE DATABASE mevzular_fms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'mevzular'@'localhost' IDENTIFIED BY 'mevzular123';
GRANT ALL PRIVILEGES ON mevzular_fms.* TO 'mevzular'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

**Run Migrations:**
```bash
# From project root
cd packages/backend

# Run migrations
npm run migrate

# Seed sample data
npm run seed
```

---

## Step 3: Start Servers (1 minute)

**Terminal 1 - Backend:**
```bash
cd packages/backend
npm run dev
```
✅ Wait for: `Server running on port 4000`

**Terminal 2 - Frontend:**
```bash
cd packages/frontend
npm run dev
```
✅ Wait for: `Local: http://localhost:5173/`

---

## Step 4: Login & Test (1 minute)

1. Open browser: `http://localhost:5173`

2. Login with test accounts:
   - **Editor:** `editor1@edebiyatdergisi.com` / `editor123`
   - **Admin:** `admin@edebiyatdergisi.com` / `admin123`
   - **Super Admin:** `admin@mevzular.com` / `admin123`

3. **Quick Test Dark Theme:**
   - Click sun/moon icon in top-right → ✅ Dark mode
   - Refresh page → ✅ Theme persists

4. **Quick Test Review Workflow:**
   - Login as Editor
   - Go to `/reviews/swipe`
   - Press "4" → ✅ Stars highlight
   - Press "Enter" → ✅ Review submitted

---

## ✅ You're Ready!

System is running. Now follow [MANUAL_TESTING_GUIDE.md](./MANUAL_TESTING_GUIDE.md) for comprehensive testing.

---

## 🔧 Troubleshooting

### Backend won't start:
```bash
# Check MySQL connection
mysql -u mevzular -pmevzular123 -P 3312 -e "SHOW DATABASES;"

# Check .env file exists
ls packages/backend/.env

# Check for port conflicts
lsof -i :4000
```

### Frontend won't start:
```bash
# Check dependencies installed
cd packages/frontend
npm install

# Check for port conflicts
lsof -i :5173
```

### Database errors:
```bash
# Verify database exists
mysql -u mevzular -pmevzular123 -P 3312 -e "USE mevzular_fms; SHOW TABLES;"

# Re-run migrations if tables missing
cd packages/backend
npm run migrate
```

### TypeScript errors:
```bash
# Rebuild shared package
cd packages/shared
npm run build

# Rebuild backend
cd ../backend
npm run build

# Check frontend types
cd ../frontend
npm run build
```

---

## 📋 System Status Checklist

Before starting testing, verify:

- ✅ MySQL running on port 3312
- ✅ Database `mevzular_fms` exists
- ✅ Migrations applied (check with `SHOW TABLES;`)
- ✅ Seed data loaded (check with `SELECT COUNT(*) FROM users;`)
- ✅ Backend .env file exists with JWT_SECRET
- ✅ Backend server running on port 4000
- ✅ Frontend server running on port 5173
- ✅ Can login with test accounts
- ✅ No console errors in browser

---

## 🎯 Next Steps

1. ✅ **Read:** [BUSINESS_LOGIC_QUESTIONS.md](./BUSINESS_LOGIC_QUESTIONS.md)
   - Answer critical questions before testing
   - Clarify desired behaviors

2. 🧪 **Test:** [MANUAL_TESTING_GUIDE.md](./MANUAL_TESTING_GUIDE.md)
   - Follow comprehensive test scenarios
   - Document any issues found

3. 📝 **Report:** Use testing report template
   - Document test results
   - Share findings with team

---

**Happy Testing! 🎉**
