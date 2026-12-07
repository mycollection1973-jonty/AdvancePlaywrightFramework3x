// 13-10-2026

import * as fs from 'fs';
import * as path from 'path';

export interface TestDataRow{
    [key: string] : string;
}

export function readCSV(filepath : string) : TestDataRow[]{
    const fullPath = path.resolve(filepath);
    const content = fs.readFileSync(fullPath, 'utf-8');
    const lines = content.trim().split("\n");

    //First line is header
    const headers = lines[0].split(",");

    //Remaing lines are data
    const data : TestDataRow[] = [];
    for (let i=1;i<lines.length;i++)
    {
        const values = lines[i].split(",");
        const row : TestDataRow = {};
        for(let j=0;j<headers.length;j++)
        {
            row[headers[j].trim()] = values[j]?.trim() || "";
        }
        data.push(row);
    }
    return data;
}