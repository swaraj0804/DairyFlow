import express from 'express';
import cors from 'cors';
import compression from 'compression';
import crypto from 'crypto';
import { db, isDatabaseConfigured, ensureDatabaseSchema } from '../db/index.js';
import { users, customers, dailyFinance, milkInward, expenses } from '../db/schema.js';
import { eq, and, sql } from 'drizzle-orm';
import {
  requireAuth,
  AuthRequest,
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
} from '../middleware/auth.js';
import { GoogleGenAI, Type } from '@google/genai';
import bcrypt from 'bcryptjs';

export const app = express();

// Trust reverse proxies (Vercel, Cloud Run, Nginx) so req.secure / X-Forwarded-Proto work accurately
app.set('trust proxy', 1);
app.use(compression());

// Safe CORS configuration: allow same-origin requests and explicitly configured deployment origins
const buildAllowedOrigins = (): Set<string> => {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  if (process.env.APP_URL) {
    origins.add(process.env.APP_URL.replace(/\/+$/, ''));
  }
  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  return origins;
};

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    if (!origin) {
      return callback(null, { origin: false });
    }
    const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
    let sameHost = false;
    if (host) {
      try {
        sameHost = new URL(origin).host === host.split(',')[0].trim();
      } catch {
        sameHost = false;
      }
    }
    const allowedOrigins = buildAllowedOrigins();
    if (sameHost || allowedOrigins.has(origin)) {
      return callback(null, { origin: true, credentials: true });
    }
    return callback(null, { origin: false });
  })
);

app.use(express.json({ limit: '10mb' }));

const getAiClient = () =>
  new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

const sanitizeUser = <T extends { password?: string | null }>(user: T | undefined | null) => {
  if (!user) return null;
  const { password: _password, ...safeUser } = user;
  return safeUser;
};

const requireDatabase = async (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) => {
  if (!isDatabaseConfigured()) {
    res.status(503).json({
      error:
        'Database is not configured. Please add DATABASE_URL (PostgreSQL connection string) in your Vercel Project Settings -> Environment Variables and redeploy.',
    });
    return;
  }
  try {
    await ensureDatabaseSchema();
    next();
  } catch (err: any) {
    console.error('[DB Initialization Error]:', err);
    res.status(503).json({
      error:
        'Unable to connect to the database. Please verify your DATABASE_URL environment variable and ensure SSL is enabled.',
    });
  }
};

// Health check
app.get('/api/health', async (_req, res) => {
  res.json({
    status: 'ok',
    databaseConfigured: isDatabaseConfigured(),
    jwtConfigured: Boolean(process.env.JWT_SECRET),
    runtime: process.env.VERCEL ? 'vercel' : 'node',
  });
});

// Receipt OCR
app.post('/api/scan-receipt', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { imageBase64 } = req.body;

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'No image provided' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: 'Receipt scanning is not configured on this server.' });
    }

    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '');

    const response = await getAiClient().models.generateContent({
      model: 'gemini-3.5-flash',
      contents: {
        parts: [
          { inlineData: { data: base64Data, mimeType: 'image/jpeg' } },
          {
            text: 'Extract the milk receipt details from this image. Extract totalQuantity (liters or kg), avgFat, avgSnf, and totalAmount (cost/price/revenue). If a value is missing, return 0.',
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            totalQuantity: { type: Type.NUMBER },
            avgFat: { type: Type.NUMBER },
            avgSnf: { type: Type.NUMBER },
            totalAmount: { type: Type.NUMBER },
          },
          required: ['totalQuantity', 'avgFat', 'avgSnf', 'totalAmount'],
        },
      },
    });

    const data = JSON.parse(response.text || '{}');
    res.json(data);
  } catch (error) {
    console.error('[API Error /api/scan-receipt]', error);
    res.status(500).json({ error: 'Failed to process receipt' });
  }
});

// Auth routes
app.post('/api/auth/signup', requireDatabase, async (req, res) => {
  try {
    const { email, password, name, farmName, phone } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    const existing = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`);

    if (existing.length > 0) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const uid = crypto.randomUUID();

    const [newUser] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        password: hashedPassword,
        name: typeof name === 'string' && name.trim() ? name.trim() : 'Farmer',
        farmName: typeof farmName === 'string' && farmName.trim() ? farmName.trim() : 'My Dairy Farm',
        phone: typeof phone === 'string' ? phone.trim() : '',
      })
      .returning();

    const token = signAuthToken({ uid: newUser.uid!, email: newUser.email });
    setAuthCookie(req, res, token);
    res.json({ status: 'success', token, user: sanitizeUser(newUser) });
  } catch (error) {
    console.error('[API Error /api/auth/signup]', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

app.post('/api/auth/login', requireDatabase, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const matchedUsers = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`);

    if (matchedUsers.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const valid = await bcrypt.compare(password, matchedUsers[0].password || '');
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signAuthToken({ uid: matchedUsers[0].uid!, email: matchedUsers[0].email });
    setAuthCookie(req, res, token);
    res.json({ status: 'success', token, user: sanitizeUser(matchedUsers[0]) });
  } catch (error) {
    console.error('[API Error /api/auth/login]', error);
    res.status(500).json({ error: 'Failed to authenticate user' });
  }
});

app.post('/api/auth/demo', requireDatabase, async (req, res) => {
  try {
    const demoEmail = 'demo@dairyflow.farm';
    let [existing] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${demoEmail}`);

    if (!existing) {
      const hashedPassword = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
      const uid = 'demo-farmer-uid';
      const [newUser] = await db
        .insert(users)
        .values({
          uid,
          email: demoEmail,
          password: hashedPassword,
          name: 'Anand Shinde',
          farmName: 'Green Pastures Dairy',
          phone: '+91 98765 43210',
        })
        .returning();
      existing = newUser;

      await db
        .insert(customers)
        .values([
          {
            id: 'c1',
            userId: uid,
            firstName: 'Ramesh',
            lastName: 'Patil',
            address: 'Plot 12, Farm Road',
            phone: '+91 98220 11223',
            email: 'ramesh@dairyflow.farm',
            milkType: 'Cow',
            shift: 'Morning',
            litres: 15,
            price: 52,
          },
          {
            id: 'c2',
            userId: uid,
            firstName: 'Suresh',
            lastName: 'Kadam',
            address: 'Sector 4, Dairy Colony',
            phone: '+91 98220 44556',
            email: 'suresh@dairyflow.farm',
            milkType: 'Buffalo',
            shift: 'Morning',
            litres: 20,
            price: 65,
          },
          {
            id: 'c3',
            userId: uid,
            firstName: 'Vikas',
            lastName: 'Deshmukh',
            address: 'Village Station Road',
            phone: '+91 98220 77889',
            email: 'vikas@dairyflow.farm',
            milkType: 'Cow',
            shift: 'Evening',
            litres: 12,
            price: 50,
          },
          {
            id: 'c4',
            userId: uid,
            firstName: 'Pooja',
            lastName: 'Jadhav',
            address: 'Near Milk Chilling Plant',
            phone: '+91 98220 99001',
            email: 'pooja@dairyflow.farm',
            milkType: 'Buffalo',
            shift: 'Evening',
            litres: 18,
            price: 68,
          },
        ])
        .onConflictDoNothing()
        .catch(() => {});
    }

    const token = signAuthToken({ uid: existing.uid!, email: existing.email });
    setAuthCookie(req, res, token);
    res.json({ status: 'success', token, user: sanitizeUser(existing) });
  } catch (error) {
    console.error('[API Error /api/auth/demo]', error);
    res.status(500).json({ error: 'Failed to login demo user' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearAuthCookie(req, res);
  res.json({ status: 'success' });
});

app.get('/api/user/profile', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const data = await db.select().from(users).where(eq(users.uid, uid));
    if (data.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(sanitizeUser(data[0]));
  } catch (error) {
    console.error('[API Error GET /api/user/profile]', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

app.put('/api/auth/password', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const { currentPassword, newPassword } = req.body || {};

    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new passwords are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long' });
    }

    const user = await db.select().from(users).where(eq(users.uid, uid));
    if (user.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const valid = await bcrypt.compare(currentPassword, user[0].password || '');
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect current password' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.update(users).set({ password: hashedPassword }).where(eq(users.uid, uid));

    res.json({ status: 'success' });
  } catch (error) {
    console.error('[API Error PUT /api/auth/password]', error);
    res.status(500).json({ error: 'Failed to update password' });
  }
});

app.put('/api/user/profile', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const { name, farmName, email, phone } = req.body || {};
    const updates: Partial<typeof users.$inferInsert> = {};
    if (typeof name === 'string') updates.name = name.trim();
    if (typeof farmName === 'string') updates.farmName = farmName.trim();
    if (typeof email === 'string') updates.email = email.trim().toLowerCase();
    if (typeof phone === 'string') updates.phone = phone.trim();

    const data = await db.update(users).set(updates).where(eq(users.uid, uid)).returning();
    res.json(sanitizeUser(data[0]));
  } catch (error) {
    console.error('[API Error PUT /api/user/profile]', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// Customers
app.get('/api/customers', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await db.select().from(customers).where(eq(customers.userId, req.user!.uid));
    res.json(data);
  } catch (error) {
    console.error('[API Error GET /api/customers]', error);
    res.status(500).json({ error: 'Failed to fetch customers' });
  }
});

app.post('/api/customers', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id, firstName, lastName, address, phone, email, milkType, shift, litres, price } = req.body || {};
    const data = await db
      .insert(customers)
      .values({
        id: id || crypto.randomUUID(),
        userId: req.user!.uid,
        firstName: String(firstName ?? ''),
        lastName: String(lastName ?? ''),
        address: String(address ?? ''),
        phone: String(phone ?? ''),
        email: String(email ?? ''),
        milkType: String(milkType ?? 'Cow'),
        shift: String(shift ?? 'Morning'),
        litres: Number(litres ?? 0),
        price: Number(price ?? 0),
      })
      .returning();
    res.json(data[0]);
  } catch (error) {
    console.error('[API Error POST /api/customers]', error);
    res.status(500).json({ error: 'Failed to add customer' });
  }
});

app.put('/api/customers/:id', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const { firstName, lastName, address, phone, email, milkType, shift, litres, price } = req.body || {};
    const updates: Partial<typeof customers.$inferInsert> = {};
    if (firstName !== undefined) updates.firstName = String(firstName);
    if (lastName !== undefined) updates.lastName = String(lastName);
    if (address !== undefined) updates.address = String(address);
    if (phone !== undefined) updates.phone = String(phone);
    if (email !== undefined) updates.email = String(email);
    if (milkType !== undefined) updates.milkType = String(milkType);
    if (shift !== undefined) updates.shift = String(shift);
    if (litres !== undefined) updates.litres = Number(litres);
    if (price !== undefined) updates.price = Number(price);

    const data = await db
      .update(customers)
      .set(updates)
      .where(and(eq(customers.id, String(req.params.id)), eq(customers.userId, req.user!.uid)))
      .returning();
    if (data.length === 0) return res.status(404).json({ error: 'Customer not found' });
    res.json(data[0]);
  } catch (error) {
    console.error('[API Error PUT /api/customers/:id]', error);
    res.status(500).json({ error: 'Failed to update customer' });
  }
});

app.delete('/api/customers/:id', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const customerId = String(req.params.id);
    const uid = req.user!.uid;
    await db
      .delete(dailyFinance)
      .where(and(eq(dailyFinance.customerId, customerId), eq(dailyFinance.userId, uid)));
    await db
      .delete(customers)
      .where(and(eq(customers.id, customerId), eq(customers.userId, uid)));
    res.json({ success: true });
  } catch (error: any) {
    console.error('[API Error DELETE /api/customers/:id]', error);
    res.status(500).json({ error: 'Failed to delete customer' });
  }
});

// Daily Finance
app.get('/api/daily-finance', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await db.select().from(dailyFinance).where(eq(dailyFinance.userId, req.user!.uid));
    res.json(data);
  } catch (error) {
    console.error('[API Error GET /api/daily-finance]', error);
    res.status(500).json({ error: 'Failed to fetch daily finance' });
  }
});

app.post('/api/daily-finance/bulk', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const { entries, date } = req.body || {};
    const uid = req.user!.uid;

    if (typeof date !== 'string' || !date) {
      return res.status(400).json({ error: 'Date is required' });
    }

    await db
      .delete(dailyFinance)
      .where(and(eq(dailyFinance.date, date), eq(dailyFinance.userId, uid)));

    if (Array.isArray(entries) && entries.length > 0) {
      const entriesWithUser = entries.map((e: any) => ({
        id: String(e.id || crypto.randomUUID()),
        userId: uid,
        date: String(e.date || date),
        customerId: String(e.customerId),
        amount: Number(e.amount ?? 0),
        confirmed: Boolean(e.confirmed),
      }));
      await db.insert(dailyFinance).values(entriesWithUser);

      await Promise.all(
        entriesWithUser.map((entry) =>
          db
            .update(customers)
            .set({ litres: entry.amount })
            .where(and(eq(customers.id, entry.customerId), eq(customers.userId, uid)))
        )
      );
    }

    res.json({ success: true });
  } catch (error) {
    console.error('[API Error POST /api/daily-finance/bulk]', error);
    res.status(500).json({ error: 'Failed to update daily finance' });
  }
});

// Milk Inward
app.get('/api/milk-inward', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await db.select().from(milkInward).where(eq(milkInward.userId, req.user!.uid));
    res.json(data);
  } catch (error) {
    console.error('[API Error GET /api/milk-inward]', error);
    res.status(500).json({ error: 'Failed to fetch milk inward' });
  }
});

app.post('/api/milk-inward', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id, date, shift, litres, temp, snf, rate, fat, totalAmount } = req.body || {};
    const data = await db
      .insert(milkInward)
      .values({
        id: id || crypto.randomUUID(),
        userId: req.user!.uid,
        date: String(date ?? ''),
        shift: String(shift ?? 'Morning'),
        litres: Number(litres ?? 0),
        temp: Number(temp ?? 0),
        snf: Number(snf ?? 0),
        rate: Number(rate ?? 0),
        fat: Number(fat ?? 0),
        totalAmount: Number(totalAmount ?? 0),
      })
      .returning();
    res.json(data[0]);
  } catch (error) {
    console.error('[API Error POST /api/milk-inward]', error);
    res.status(500).json({ error: 'Failed to add milk inward' });
  }
});

app.put('/api/milk-inward/:id', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const { date, shift, litres, temp, snf, rate, fat, totalAmount } = req.body || {};
    const updates: Partial<typeof milkInward.$inferInsert> = {};
    if (date !== undefined) updates.date = String(date);
    if (shift !== undefined) updates.shift = String(shift);
    if (litres !== undefined) updates.litres = Number(litres);
    if (temp !== undefined) updates.temp = Number(temp);
    if (snf !== undefined) updates.snf = Number(snf);
    if (rate !== undefined) updates.rate = Number(rate);
    if (fat !== undefined) updates.fat = Number(fat);
    if (totalAmount !== undefined) updates.totalAmount = Number(totalAmount);

    const data = await db
      .update(milkInward)
      .set(updates)
      .where(and(eq(milkInward.id, String(req.params.id)), eq(milkInward.userId, req.user!.uid)))
      .returning();
    if (data.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(data[0]);
  } catch (error) {
    console.error('[API Error PUT /api/milk-inward/:id]', error);
    res.status(500).json({ error: 'Failed to update milk inward' });
  }
});

app.delete('/api/milk-inward/:id', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .delete(milkInward)
      .where(and(eq(milkInward.id, String(req.params.id)), eq(milkInward.userId, req.user!.uid)));
    res.json({ success: true });
  } catch (error) {
    console.error('[API Error DELETE /api/milk-inward/:id]', error);
    res.status(500).json({ error: 'Failed to delete milk inward' });
  }
});

// Expenses
app.get('/api/expenses', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const data = await db.select().from(expenses).where(eq(expenses.userId, req.user!.uid));
    res.json(data);
  } catch (error) {
    console.error('[API Error GET /api/expenses]', error);
    res.status(500).json({ error: 'Failed to fetch expenses' });
  }
});

app.post('/api/expenses', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const { id, date, name, price } = req.body || {};
    const data = await db
      .insert(expenses)
      .values({
        id: id || crypto.randomUUID(),
        userId: req.user!.uid,
        date: String(date ?? ''),
        name: String(name ?? ''),
        price: Number(price ?? 0),
      })
      .returning();
    res.json(data[0]);
  } catch (error) {
    console.error('[API Error POST /api/expenses]', error);
    res.status(500).json({ error: 'Failed to add expense' });
  }
});

app.put('/api/expenses/:id', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    const { date, name, price } = req.body || {};
    const updates: Partial<typeof expenses.$inferInsert> = {};
    if (date !== undefined) updates.date = String(date);
    if (name !== undefined) updates.name = String(name);
    if (price !== undefined) updates.price = Number(price);

    const data = await db
      .update(expenses)
      .set(updates)
      .where(and(eq(expenses.id, String(req.params.id)), eq(expenses.userId, req.user!.uid)))
      .returning();
    if (data.length === 0) return res.status(404).json({ error: 'Expense not found' });
    res.json(data[0]);
  } catch (error) {
    console.error('[API Error PUT /api/expenses/:id]', error);
    res.status(500).json({ error: 'Failed to update expense' });
  }
});

app.delete('/api/expenses/:id', requireDatabase, requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .delete(expenses)
      .where(and(eq(expenses.id, String(req.params.id)), eq(expenses.userId, req.user!.uid)));
    res.json({ success: true });
  } catch (error) {
    console.error('[API Error DELETE /api/expenses/:id]', error);
    res.status(500).json({ error: 'Failed to delete expense' });
  }
});

// Global API error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Unhandled API Error]:', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default app;
