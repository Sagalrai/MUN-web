import { parse } from 'csv-parse/sync';
import Delegate from '../models/delegate.js';
import Volunteer from '../models/Volunteer.js';

const fields = {
  delegates: ['name', 'email', 'phone', 'school', 'committee', 'country'],
  volunteers: ['name', 'email', 'phone', 'school', 'role'],
};
const MAX_IMPORT_ROWS = 1000;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+977\d{10}$/;

const validateRows = (rows, type) => {
  const seenEmails = new Set();
  return rows.map((row, index) => {
    const data = Object.fromEntries(fields[type].map((field) => [field, String(row[field] || '').trim()]));
    data.email = data.email.toLowerCase();
    const errors = [];
    for (const field of fields[type]) {
      if (!data[field]) errors.push(`${field} is required`);
    }
    if (data.name.length > 100) errors.push('name must be 100 characters or fewer');
    if (data.email && (!emailPattern.test(data.email) || data.email.length > 254)) errors.push('email must be valid and 254 characters or fewer');
    if (data.phone && !phonePattern.test(data.phone)) errors.push('phone must use +977 followed by 10 digits');
    if (data.school.length > 150) errors.push('school must be 150 characters or fewer');
    if (type === 'delegates' && (data.committee.length > 100 || data.country.length > 100)) errors.push('committee and country must be 100 characters or fewer');
    if (type === 'volunteers' && data.role.length > 100) errors.push('role must be 100 characters or fewer');
    if (data.email && seenEmails.has(data.email)) errors.push('email is duplicated in this file');
    if (data.email) seenEmails.add(data.email);
    return { row: index + 2, data, valid: errors.length === 0, errors };
  });
};

const findExistingEmails = async (Model, conferenceId, rows) => {
  const emails = rows.filter((row) => row.valid).map((row) => row.data.email);
  if (!emails.length) return new Set();
  const existing = await Model.find({ conferenceId, email: { $in: emails } }).select('email').lean();
  return new Set(existing.map((record) => record.email));
};

const markExistingEmails = (rows, existingEmails) => rows.map((row) => {
  if (!existingEmails.has(row.data.email)) return row;
  return { ...row, valid: false, errors: [...row.errors, 'email already exists in this conference'] };
});

export const previewImport = async (req, res) => {
  try {
    const { type } = req.body;
    if (!fields[type]) return res.status(400).json({ message: 'Import type must be delegates or volunteers' });
    if (!req.file) return res.status(400).json({ message: 'CSV file is required' });
    const rows = parse(req.file.buffer, { columns: true, skip_empty_lines: true, trim: true, bom: true, max_record_size: 4096 });
    const headers = Object.keys(rows[0] || {});
    const unknownFields = headers.filter((field) => !fields[type].includes(field));
    const missingFields = fields[type].filter((field) => !headers.includes(field));
    if (unknownFields.length) return res.status(400).json({ message: `Unexpected columns: ${unknownFields.join(', ')}` });
    if (missingFields.length) return res.status(400).json({ message: `Missing columns: ${missingFields.join(', ')}` });
    if (rows.length > MAX_IMPORT_ROWS) return res.status(413).json({ message: `CSV files may contain at most ${MAX_IMPORT_ROWS} data rows` });

    const Model = type === 'delegates' ? Delegate : Volunteer;
    const validatedRows = validateRows(rows, type);
    const validated = markExistingEmails(validatedRows, await findExistingEmails(Model, req.conference._id, validatedRows));
    res.json({
      type,
      total: validated.length,
      valid: validated.filter((row) => row.valid).length,
      invalid: validated.filter((row) => !row.valid).length,
      rows: validated,
    });
  } catch (error) {
    if (error.code === 'CSV_RECORD_INCONSISTENT_COLUMNS' || error.code === 'CSV_MAX_RECORD_SIZE') {
      return res.status(400).json({ message: 'CSV rows must have consistent columns and stay within the allowed row size' });
    }
    console.error('CSV import preview failed', error.message);
    res.status(400).json({ message: 'Unable to parse or validate this CSV file' });
  }
};

export const confirmImport = async (req, res) => {
  const { type, rows } = req.body;
  if (!fields[type] || !Array.isArray(rows) || !rows.length) {
    return res.status(400).json({ message: 'A valid import type and rows are required' });
  }
  if (rows.length > MAX_IMPORT_ROWS) {
    return res.status(413).json({ message: `Imports may contain at most ${MAX_IMPORT_ROWS} rows` });
  }

  const Model = type === 'delegates' ? Delegate : Volunteer;
  try {
    const validated = validateRows(rows, type);
    if (validated.some((row) => !row.valid)) {
      return res.status(400).json({ message: 'One or more import rows are invalid. Preview and correct the file before confirming.' });
    }
    const existingEmails = await findExistingEmails(Model, req.conference._id, validated);
    if (validated.some((row) => existingEmails.has(row.data.email))) {
      return res.status(409).json({ message: 'One or more email addresses already exist in this conference. Preview the file again.' });
    }

    let imported = 0;
    for (const row of validated) {
      try {
        await Model.create({ ...row.data, conferenceId: req.conference._id });
        imported += 1;
      } catch (error) {
        if (error?.code === 11000) {
          return res.status(409).json({
            message: imported
              ? `Import stopped at CSV row ${row.row}; ${imported} records were saved. Resolve the duplicate and import the remaining rows.`
              : `CSV row ${row.row} conflicts with an existing record. No records were imported.`,
            imported,
            failedRow: row.row,
          });
        }
        console.error('CSV import stopped after a database error', { row: row.row, imported, message: error.message });
        return res.status(500).json({
          message: imported
            ? `Import stopped at CSV row ${row.row}; ${imported} records were saved. Retry with only the remaining rows.`
            : 'Unable to save imported records',
          imported,
          failedRow: row.row,
        });
      }
    }
    res.status(201).json({ imported });
  } catch (error) {
    console.error('CSV import validation failed', error.message);
    res.status(500).json({ message: 'Unable to validate import rows' });
  }
};
