const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

// Target paths
const excelPath = '/Users/josemonlinson/Downloads/indent.xlsx';
const outputPath = path.join(__dirname, 'app/data/medicines.js');

try {
  // Read Excel file
  const workbook = XLSX.readFile(excelPath);
  const sheetName = workbook.SheetNames[0]; // Assuming data is in the first sheet
  const worksheet = workbook.Sheets[sheetName];
  
  // Convert to JSON
  const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
  
  // Array to hold parsed medicines
  const medicines = [];
  
  // Find column indices by scanning the first few rows for headers
  let codeIndex = -1;
  let nameIndex = -1;
  let headerRow = -1;

  for (let r = 0; r < Math.min(10, rawData.length); r++) {
    const row = rawData[r];
    if (!row) continue;
    
    for (let c = 0; c < row.length; c++) {
      const val = String(row[c] || '').toLowerCase().trim();
      if (val.includes('sku code') || val === 'code' || val === 'sku') {
        codeIndex = c;
      }
      if (val.includes('sku name') || val === 'name' || val === 'medicine') {
        nameIndex = c;
      }
    }
    
    // If we found both, break
    if (codeIndex !== -1 && nameIndex !== -1) {
      headerRow = r;
      break;
    }
  }

  // Fallback if headers aren't exactly found but we see data structure
  if (codeIndex === -1 && nameIndex === -1) {
    console.log("Headers not explicitly found. Assuming column 0 is Code and column 1 is Name based on screenshots.");
    codeIndex = 0;
    nameIndex = 1;
    // Guess start row is 1 assuming row 0 has some headers
    headerRow = 0; 
  }

  // Iterate through data rows
  for (let i = headerRow + 1; i < rawData.length; i++) {
    const row = rawData[i];
    if (!row || row.length === 0) continue;
    
    const code = row[codeIndex];
    const name = row[nameIndex];
    
    if (code && name) {
      medicines.push({
        code: String(code).trim(),
        name: String(name).trim()
      });
    }
  }

  if (medicines.length === 0) {
    console.error("No valid medicine rows found in the Excel file!");
    process.exit(1);
  }

  // Write to medicines.js
  const jsContent = `// Automatically extracted from your Excel file!
export const medicinesData = ${JSON.stringify(medicines, null, 2)};
`;

  fs.writeFileSync(outputPath, jsContent);
  console.log(`Success! Imported ${medicines.length} medicines into the application.`);
  
} catch (error) {
  console.error("Error parsing the excel file:", error);
  process.exit(1);
}
