import React from 'react';
import { Box, Typography, TextField, Link } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import { IconCloudUpload, IconCircleCheck } from '@tabler/icons-react';
import apiService from '../../../../../services/api';
import { inputSx } from '../../components/HrUi';

export const ID_FILE_MAX_MB = 10;
const ID_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];

/** Returns an error message when the picked file is not PDF/JPG/PNG or is over 10 MB. */
export const checkIdFile = (file) => {
  if (!file) return '';
  if (!ID_FILE_TYPES.includes(file.type)) return 'Only PDF, JPG or PNG files are allowed';
  if (file.size > ID_FILE_MAX_MB * 1024 * 1024) return `File is larger than ${ID_FILE_MAX_MB} MB`;
  return '';
};

// One row per document: Number | Issue date | Expiry date | Attach (upload box).
const LABELS = {
  Passport: { number: 'Passport Number', placeholder: 'Enter passport number', attach: 'Passport' },
  'Emirates ID': { number: 'EID Number', placeholder: 'Enter Emirates ID number', attach: 'EID' },
  'UAE Visa': { number: 'Visa Number', placeholder: 'Enter visa number', attach: 'Visa' },
  'Labour Card': { number: 'Labour Card Number', placeholder: 'Enter labour card number', attach: 'Labour Card' },
};

const Req = ({ on }) => (on ? <Box component="span" sx={{ color: 'error.main' }}> *</Box> : null);

const Heading = ({ children, required }) => (
  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.75 }}>
    {children}<Req on={required} />
  </Typography>
);

/**
 * Identity numbers & dates, laid out one document per row (number, issue date, expiry date, upload).
 * `docs` is the list from IDENTITY_DOCS; `existing` maps type -> already stored document row (edit mode).
 */
const IdentityRowsForm = ({
  docs, values, onChange, files, onFile, errors = {}, required = false, existing = {},
}) => (
  <LocalizationProvider dateAdapter={AdapterDayjs}>
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {docs.map((def) => {
        const t = LABELS[def.type] || { number: `${def.type} number`, placeholder: '', attach: def.type };
        const picked = files[def.type];
        const stored = existing[def.type];
        const fileErr = errors[`${def.type}:file`];
        const dateField = (k, label, placeholder) => (
          <Box>
            <Heading required={required}>{label}</Heading>
            <DatePicker
              value={values[def[k]] ? dayjs(values[def[k]]) : null}
              onChange={(nv) => onChange(def[k], nv && nv.isValid() ? nv.format('YYYY-MM-DD') : '')}
              slotProps={{
                textField: {
                  fullWidth: true, placeholder, error: !!errors[def[k]], helperText: errors[def[k]] || '', sx: inputSx,
                },
              }}
            />
          </Box>
        );
        return (
          <Box
            key={def.type}
            sx={{
              display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, minmax(0, 1fr))' },
              gap: 2, p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 3, alignItems: 'start',
            }}
          >
            <Box>
              <Heading required={required}>{t.number}</Heading>
              <TextField
                fullWidth placeholder={t.placeholder} value={values[def.number] ?? ''}
                onChange={(e) => onChange(def.number, e.target.value)}
                error={!!errors[def.number]} helperText={errors[def.number] || ''} sx={inputSx}
              />
            </Box>
            {dateField('issue', 'Issue Date', 'Select issue date')}
            {dateField('expiry', 'Expiry Date', 'Select expiry date')}
            <Box>
              <Heading required={required}>Attach {t.attach}</Heading>
              <Box
                component="label"
                sx={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.25,
                  minHeight: 78, px: 1.5, py: 1, borderRadius: 2, cursor: 'pointer', textAlign: 'center',
                  border: '1.5px dashed', borderColor: fileErr ? 'error.main' : 'divider',
                  bgcolor: (th) => alpha(th.palette.primary.main, picked ? 0.08 : 0.03),
                  '&:hover': { bgcolor: (th) => alpha(th.palette.primary.main, 0.08) },
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'primary.main', fontWeight: 600, maxWidth: '100%' }}>
                  {picked ? <IconCircleCheck size={18} /> : <IconCloudUpload size={20} />}
                  <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 14 }}>
                    {picked ? picked.name : `${stored ? 'Replace' : 'Upload'} ${t.attach}`}
                  </Box>
                </Box>
                <Typography variant="caption" color="text.secondary">PDF, JPG, PNG (Max {ID_FILE_MAX_MB} MB)</Typography>
                <input
                  type="file" hidden accept="application/pdf,image/jpeg,image/png"
                  onChange={(e) => { onFile(def.type, e.target.files?.[0] || null); e.target.value = ''; }}
                />
              </Box>
              {fileErr && <Typography variant="caption" color="error" display="block" mt={0.5}>{fileErr}</Typography>}
              {stored?.file_path && !picked && (
                <Link href={apiService.getUploadUrl(stored.file_path)} target="_blank" rel="noopener noreferrer" variant="caption" display="block" mt={0.5}>
                  View current file
                </Link>
              )}
            </Box>
          </Box>
        );
      })}
    </Box>
  </LocalizationProvider>
);

export default IdentityRowsForm;
