import React, { useState } from 'react';
import { Badge, Box, Button, Chip, Collapse, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconAdjustmentsHorizontal, IconChevronDown, IconX } from '@tabler/icons-react';

/** A labelled group of filter fields laid out on an even grid. Use `wide` for a field that should span the whole row. */
export const FilterGroup = ({ label, children }) => (
  <Box>
    <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6, display: 'block', mb: 1 }}>{label}</Typography>
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}>{children}</Box>
  </Box>
);

/**
 * Collapsible search & filters for list pages. Closed by default: a toolbar shows a "Search & filters" button with the
 * number of active filters, and each active filter as a removable chip. `chips` = [{ key, label, value, onDelete }].
 */
const FilterPanel = ({ chips = [], onClearAll, children, defaultOpen = false, title = 'Search & filters' }) => {
  const theme = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  const count = chips.length;
  return (
    <Box sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap sx={{ px: 2, py: 1.25 }}>
        <Badge badgeContent={count} color="primary" invisible={!count} sx={{ '& .MuiBadge-badge': { fontWeight: 800 } }}>
          <Button
            onClick={() => setOpen((o) => !o)}
            variant={open ? 'contained' : 'outlined'}
            size="small"
            startIcon={<IconAdjustmentsHorizontal size={17} />}
            endIcon={<IconChevronDown size={16} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />}
            sx={{ borderRadius: 2.5, fontWeight: 700, px: 1.75 }}
          >
            {title}
          </Button>
        </Badge>
        {chips.map((c) => (
          <Chip
            key={c.key}
            size="small"
            onDelete={c.onDelete}
            deleteIcon={<IconX size={14} />}
            label={(
              <Box component="span" sx={{ display: 'inline-flex', gap: 0.5, maxWidth: 260 }}>
                <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>{c.label}:</Box>
                <Box component="span" sx={{ fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.value}</Box>
              </Box>
            )}
            sx={{ borderRadius: 2, bgcolor: alpha(theme.palette.primary.main, 0.09), border: '1px solid', borderColor: alpha(theme.palette.primary.main, 0.25) }}
          />
        ))}
        {count > 0 && onClearAll && (
          <Button size="small" color="inherit" onClick={onClearAll} sx={{ color: 'text.secondary', fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 3 }}>Clear all</Button>
        )}
      </Stack>
      <Collapse in={open} timeout={200}>
        <Stack spacing={2.5} sx={{ px: 2, pt: 1, pb: 2.5, bgcolor: alpha(theme.palette.primary.main, 0.025), borderTop: '1px solid', borderColor: 'divider' }}>
          {children}
        </Stack>
      </Collapse>
    </Box>
  );
};

export default FilterPanel;
