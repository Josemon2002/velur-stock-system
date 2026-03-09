import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import nodemailer from 'nodemailer';

export async function POST(request) {
  try {
    const { items } = await request.json();

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ message: 'Invalid or missing items data.' }, { status: 400 });
    }

    if (!process.env.EMAIL_APP_PASSWORD) {
      return NextResponse.json({
        message: 'Configuration error: EMAIL_APP_PASSWORD is not set in the .env file. Please ask developer to verify instructions.'
      }, { status: 500 });
    }

    // 1. Generate Excel File
    // Map data to match column structure perfectly (Sku Code, Sku Name, Full Qty)
    const excelData = items.map(item => ({
      'Sku Code': item.skuCode,
      'Sku Name': item.skuName,
      'Full Qty': item.fullQty
    }));

    const worksheet = XLSX.utils.json_to_sheet(excelData);

    // Set column widths for better readability
    const wscols = [
      { wch: 15 }, // Sku Code
      { wch: 45 }, // Sku Name
      { wch: 15 }  // Full Qty
    ];
    worksheet['!cols'] = wscols;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Stock Data');

    // Create a buffer from the workbook
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    // 2. Setup Nodemailer
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'drlinsonmk@gmail.com',
        pass: process.env.EMAIL_APP_PASSWORD,
      },
    });

    const dateStr = new Date().toLocaleDateString('en-IN').replace(/\//g, '-');

    // 3. Send Email
    const mailOptions = {
      from: 'drlinsonmk@gmail.com',
      to: 'thrissurbr@aryavaidyasala.com',  // Production Branch Email
      subject: 'Velur',
      text: 'Please find attached the latest stock requirements for Velur branch.',
      attachments: [
        {
          filename: `Stock_Velur_${dateStr}.xlsx`,
          content: excelBuffer,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        }
      ]
    };

    await transporter.sendMail(mailOptions);

    return NextResponse.json({ message: 'Email sent successfully!' }, { status: 200 });

  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
