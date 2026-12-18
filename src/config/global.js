import { fileURLToPath } from 'url';
import chalk from 'chalk';
import path from 'path';
import * as cheerio from 'cheerio';
import fetch from 'node-fetch';
import axios from 'axios';
import moment from 'moment-timezone';
import { promises as fs } from 'fs';
import { jidNormalizedUser } from '@whiskeysockets/baileys';

Object.assign(global, { cheerio, fs, fetch, axios, moment });

const readApiKey = () => {
    try {
        const file = path.resolve(process.cwd(), 'sessions', 'apikey.json');
        const data = JSON.parse(fs.readFileSync(file, 'utf8'));
        return String(data?.apikey || '').trim();
    } catch {
        return '';
    }
};

global.apikey = readApiKey() || 'dix_free';
global.ch = '120363429339168954@newsletter';
global.rmr = String.fromCharCode(8206).repeat(850);

global.owner = ['5493772402638'];
global.dev1 = ['5493772402638'];
global.developer = 'Powered by Axelix09';
global.v = '5'