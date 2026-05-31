import { Router, type Request, type Response } from 'express';
import { userRepository } from '../repositories/userRepository.js';
import { generateToken, verifyToken } from '../services/authService.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

router.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      res.status(400).json({ error: '用户名、邮箱和密码均为必填项' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: '密码长度至少为6位' });
      return;
    }

    const existingUser = await userRepository.findByUsername(username);
    if (existingUser) {
      res.status(409).json({ error: '用户名已存在' });
      return;
    }

    const existingEmail = await userRepository.findByEmail(email);
    if (existingEmail) {
      res.status(409).json({ error: '邮箱已被注册' });
      return;
    }

    const user = await userRepository.create({ username, email, password });
    const token = generateToken({ userId: user.id, username: user.username });

    res.status(201).json({
      message: '注册成功',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error('注册错误:', err);
    res.status(500).json({ error: '注册失败，请稍后重试' });
  }
});

router.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ error: '用户名和密码均为必填项' });
      return;
    }

    const user = await userRepository.findByUsername(username);
    if (!user) {
      res.status(401).json({ error: '用户名或密码错误' });
      return;
    }

    const isValidPassword = await userRepository.verifyPassword(user, password);
    if (!isValidPassword) {
      res.status(401).json({ error: '用户名或密码错误' });
      return;
    }

    const token = generateToken({ userId: user.id, username: user.username });

    res.json({
      message: '登录成功',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    console.error('登录错误:', err);
    res.status(500).json({ error: '登录失败，请稍后重试' });
  }
});

router.get('/me', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const user = await userRepository.findById(userId);

    if (!user) {
      res.status(404).json({ error: '用户不存在' });
      return;
    }

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      createdAt: user.createdAt,
    });
  } catch (err) {
    console.error('获取用户信息错误:', err);
    res.status(500).json({ error: '获取用户信息失败' });
  }
});

router.post('/logout', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  res.json({ message: '登出成功' });
});

router.post('/verify', async (req: Request, res: Response): Promise<void> => {
  try {
    const { token } = req.body;

    if (!token) {
      res.status(400).json({ error: '未提供令牌' });
      return;
    }

    const payload = verifyToken(token);
    if (!payload) {
      res.status(401).json({ valid: false, error: '令牌无效或已过期' });
      return;
    }

    res.json({
      valid: true,
      userId: payload.userId,
      username: payload.username,
      expiresAt: payload.exp ? new Date(payload.exp * 1000).toISOString() : null,
    });
  } catch (err) {
    console.error('令牌验证错误:', err);
    res.status(500).json({ error: '令牌验证失败' });
  }
});

export default router;
