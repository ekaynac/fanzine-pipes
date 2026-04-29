# 🚀 Start Servers - Mevzular FMS

## ✅ Prerequisites Completed:
- ✅ Backend `.env` file created with secure JWT_SECRET
- ✅ TypeScript compilation errors fixed
- ✅ All code ready for testing

---

## ⚠️ MySQL Database Required

**Status:** MySQL is not running on port 3312

### **Quick Setup Options:**

#### **Option A: Use Docker (Easiest)**
```bash
# Start MySQL in Docker
docker run --name mevzular-mysql \
  -e MYSQL_ROOT_PASSWORD=123456 \
  -e MYSQL_DATABASE=mevzular_fms \
  -e MYSQL_USER=mevzular \
  -e MYSQL_PASSWORD=mevzular123 \
  -p 3312:3306 \
  -d mysql:8.0

# Wait 10 seconds for MySQL to start
sleep 10
```

#### **Option B: Use Local MySQL**
If you have MySQL installed locally:

```bash
# Start MySQL service (Mac)
brew services start mysql

# OR (Linux)
sudo systemctl start mysql

# Then update .env file:
# Change DB_PORT=3312 to DB_PORT=3306 (your MySQL port)
```

#### **Option C: Install MySQL**
```bash
# Mac
brew install mysql
brew services start mysql

# Linux (Ubuntu/Debian)
sudo apt-get install mysql-server
sudo systemctl start mysql
```

---

## 📊 Database Setup Steps

Once MySQL is running:

### 1. Create Database & User
```bash
# Connect to MySQL (adjust port if needed)
mysql -u root -p -P 3312

# Run these commands:
CREATE DATABASE mevzular_fms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'mevzular'@'localhost' IDENTIFIED BY 'mevzular123';
GRANT ALL PRIVILEGES ON mevzular_fms.* TO 'mevzular'@'localhost';
CREATE USER 'mevzular'@'%' IDENTIFIED BY 'mevzular123';
GRANT ALL PRIVILEGES ON mevzular_fms.* TO 'mevzular'@'%';
FLUSH PRIVILEGES;
EXIT;
```

### 2. Run Migrations
```bash
cd /Users/eneskaynakci/Github/fanzine-pipes/packages/backend
npm run migrate
```

### 3. Seed Test Data
```bash
npm run seed
```

This creates:
- 5 tenants
- 15 users (super admin, admins, editors)
- 10 issues
- 30 submissions

---

## 🚀 Start Servers

### Terminal 1 - Backend:
```bash
cd /Users/eneskaynakci/Github/fanzine-pipes/packages/backend
npm run dev
```
✅ Wait for: `Server running on port 4000`

### Terminal 2 - Frontend:
```bash
cd /Users/eneskaynakci/Github/fanzine-pipes/packages/frontend
npm run dev
```
✅ Wait for: `Local: http://localhost:5173/`

---

## 🔑 Test Credentials

Once servers are running, open: **http://localhost:5173**

### **Test Accounts:**

| Role | Email | Password | Use For |
|------|-------|----------|---------|
| **Editor** | editor1@edebiyatdergisi.com | editor123 | Test review workflow, blind review |
| **Fanzine Admin** | admin@edebiyatdergisi.com | admin123 | Test admin decisions, manage submissions |
| **Super Admin** | admin@mevzular.com | admin123 | Test global features, multi-tenant |

---

## ✨ Quick Testing Checklist

### 1. **Test Dark Theme (30 seconds)**
- Login with any account
- Click sun/moon icon in top-right
- See theme change instantly
- Refresh page → theme persists ✅

### 2. **Test Editor Review Workflow (2 minutes)**
- Login as: `editor1@edebiyatdergisi.com` / `editor123`
- Go to: `/reviews/swipe`
- Press "4" key → ⭐⭐⭐⭐ stars highlight
- Press "Enter" → Review submitted
- Auto-navigates to next submission ✅

### 3. **Test Admin Decision Workflow (2 minutes)**
- Login as: `admin@edebiyatdergisi.com` / `admin123`
- Go to: `/reviews/swipe`
- See statistics card with average rating
- Press "P" key → Basılı (Print) decision
- Submission status changes to ACCEPTED ✅

### 4. **Test Mobile Responsiveness (1 minute)**
- Open DevTools (F12)
- Toggle device toolbar (mobile view)
- See stacked layout (content top, panel bottom)
- Test touch interactions ✅

---

## 🎯 What's Working

### ✅ **Fully Implemented:**
1. Dark/Light theme with localStorage persistence
2. Modern UI with gradients and animations
3. Review workflow (editor ratings, admin decisions)
4. Blind review (editors don't see author names)
5. Keyboard shortcuts (1-5, Enter, P, W, R)
6. Mobile-responsive design
7. Active issue filtering
8. Role-based access control
9. Issue reactivation
10. Auto-navigation after review

### ⚠️ **Not Configured (Optional for Testing):**
- AWS S3 (file uploads will fail, but manual submissions work)
- Email SMTP (invitations won't send, but can test with existing users)

---

## 🐛 Troubleshooting

### Backend won't start:
```bash
# Check MySQL is running
lsof -i :3312  # Or :3306

# Check .env file exists
cat /Users/eneskaynakci/Github/fanzine-pipes/packages/backend/.env

# Check logs
tail -50 /tmp/backend.log
```

### Frontend won't start:
```bash
# Kill existing process
lsof -ti :5173 | xargs kill -9

# Restart
cd /Users/eneskaynakci/Github/fanzine-pipes/packages/frontend
npm run dev
```

### Database connection error:
```bash
# Verify database exists
mysql -u mevzular -pmevzular123 -P 3312 -e "SHOW DATABASES;"

# Re-run migrations if needed
cd /Users/eneskaynakci/Github/fanzine-pipes/packages/backend
npm run migrate
```

### Port already in use:
```bash
# Kill process on port 4000
lsof -ti :4000 | xargs kill -9

# Kill process on port 5173
lsof -ti :5173 | xargs kill -9
```

---

## 📋 Quick Commands Reference

```bash
# Start MySQL (Docker)
docker start mevzular-mysql

# Stop servers
lsof -ti :4000 | xargs kill -9  # Backend
lsof -ti :5173 | xargs kill -9  # Frontend

# View logs
tail -f /tmp/backend.log  # Backend logs
tail -f /tmp/frontend.log  # Frontend logs

# Database queries
mysql -u mevzular -pmevzular123 -P 3312 mevzular_fms

# Rebuild if needed
cd /Users/eneskaynakci/Github/fanzine-pipes
npm run build  # Builds all packages
```

---

## 🎉 Ready to Test!

Once both servers are running:
1. Open: http://localhost:5173
2. Login with test credentials
3. Test features using [MANUAL_TESTING_GUIDE.md](./MANUAL_TESTING_GUIDE.md)
4. Answer questions in [BUSINESS_LOGIC_QUESTIONS.md](./BUSINESS_LOGIC_QUESTIONS.md)

**Have fun testing!** 🚀
