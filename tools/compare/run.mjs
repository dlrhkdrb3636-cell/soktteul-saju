import { calculateFourPillars as f } from 'manseryeok';
import fs from 'fs';
const c = JSON.parse(fs.readFileSync('cases.json'));
const out = c.map(([year,month,day,hour,minute])=>{const r=f({year,month,day,hour,minute});const g=p=>p.heavenlyStem+p.earthlyBranch;return [g(r.year),g(r.month),g(r.day),g(r.hour)];});
fs.writeFileSync('mans.json', JSON.stringify(out));
