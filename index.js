import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import express from "express";
import multer from 'multer';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// const express = require('express')
const app = express()

const upload = multer();
const port = process.env.PORT||3000

const ai = new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY});
app.use(cors());
// allow larger payloads (files encoded as base64 can be big)
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ limit: '20mb', extended: true }));
app.use(express.static(path.join(__dirname, 'frontend')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
})

app.post('/api/chat', upload.single('document'), async (req, res) => {
    try {
        let conversation = req.body;
        
        // If conversation is sent as JSON string, parse it
        if (typeof conversation === 'string') {
            conversation = JSON.parse(conversation);
        }
        
        // Validate conversation is an array
        if (!Array.isArray(conversation)) {
            throw new Error('Messages must be an Array!');
        }

        // Map conversation to Gemini format
        const contents = conversation.map(({role, text}) => ({
            role,
            parts: [{text}]
        }));

        // If a file was uploaded, add it to the contents
        if (req.file) {
            const base64document = req.file.buffer.toString("base64");
            contents.push({
                parts: [{
                    inlineData: {
                        data: base64document,
                        mimeType: req.file.mimetype
                    }
                }]
            });
        }

        console.log('request:', conversation );
        // Generate response from Gemini
        const response = await ai.models.generateContent({
            model: process.env.MODEL,
            contents,
            config: {
                temperature: 0.9,
                systemInstruction: "Jawab hanya menggunakan bahasa Indonesia, jawab seperti anda menjelaskan untuk anak kelas 5 sd"
            }
        });
        res.status(200).json({result: response.text});
        
        console.log('Gemini response:', response);
        
    } catch (error) {
        res.status(500).json({error: error.message});
    }
})


app.listen(port, () => {

  console.log(`Example app listening on port ${port}`);

});
