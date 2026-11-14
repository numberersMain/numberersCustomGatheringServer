import type { Express } from "express";
import { body, validationResult } from "express-validator";
import { compare, hash } from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "./types/user.ts";
import { instance } from "./persistance/persistance.ts";

const privateKey:string = "Teflon64Pfanne32Hubert1010Haus;Kartoffel..."

export function registerRegisterUser(app: Express) {
    app.post('/register',
        [
        body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters long'),
        ],
        async (req: any, res: any) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

        const { username, password } = req.body;

        try {
            const hashedPassword = await hash(password, 10);
            const userObj = new User( username, hashedPassword );
            await instance.storeUser(username, userObj);
            res.status(201).json({ message: 'User registered successfully' });
        } catch (err: any) {
            res.status(500).json({ message: 'Error registering user', error: err.message });
        }
        }
    );
}

export function registerLogIn(app: Express) {
    app.post('/login', async (req, res) => {
        const { username, password } = req.body;

        try {
            var userObj;
            try {
                userObj = instance.loadUser(username);
            } catch (error) {
                throw new Error("User not found");
            }
            if (!userObj) return res.status(400).json({ message: 'Invalid credentials' });

            const isMatch = await compare(password, userObj.pass);
            if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

            const token = jwt.sign({ id: userObj.username }, privateKey, { expiresIn: '1h' });
            res.status(200).json({ token, message: 'Logged in successfully', user: {...userObj, password: ""} });
        } catch (err:any) {
            res.status(500).json({ message: 'Error logging in', error: err.message });
        }
    });
}

export const authMiddleware = (req:any, res:any, next:any) => {
  const token = req.header('Authorization').split("Bearer ")[1];
  if (!token) return res.status(401).json({ message: 'Access denied. No token provided.' });

  try {
    const decoded = jwt.verify(token, privateKey);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(400).json({ message: 'Invalid token' });
  }
};
