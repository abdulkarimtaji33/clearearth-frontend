import React from 'react';
import { Box, Chip } from '@mui/material';

export const ASSET_STATUS = {
  in_stock: { label: 'In stock', color: 'success' },
  reserved: { label: 'Reserved', color: 'warning' },
  sold: { label: 'Sold', color: 'info' },
  scrapped: { label: 'Scrapped', color: 'error' },
};

export const GRADES = [
  { value: 'A', hint: 'Like new', color: 'success' },
  { value: 'B', hint: 'Good, used', color: 'primary' },
  { value: 'C', hint: 'Visible wear', color: 'warning' },
  { value: 'D', hint: 'Not for sale', color: 'error' },
];

/** Grade D is e-waste: it cannot be sold or put on a sale outbound. */
export const NOT_FOR_SALE = ['D'];

export const StatusChip = ({ status, ...rest }) => (
  <Chip size="small" label={ASSET_STATUS[status]?.label || status} color={ASSET_STATUS[status]?.color || 'default'} sx={{ fontWeight: 700 }} {...rest} />
);

export const GradeChip = ({ grade }) => (grade ? (
  <Chip size="small" variant="outlined" label={`Grade ${grade}`} color={GRADES.find((g) => g.value === grade)?.color || 'default'} sx={{ fontWeight: 700 }} />
) : <Box component="span" sx={{ color: 'text.disabled' }}>—</Box>);
