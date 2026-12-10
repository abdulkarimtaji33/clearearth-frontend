import React, { useEffect, useState } from 'react';
import { Box, Typography, Stack, Paper, Chip, Button, LinearProgress, Skeleton, Tooltip } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconBoxSeam, IconMapPin, IconLock, IconArrowRight, IconCornerDownRight, IconQrcode } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import apiService from '../../../services/api';
import { STATUS_COLOR, TagChip, stockOf, num, withUnit } from './WarehouseTracking';

const Figure = ({ label, value, color }) => (
  <Box sx={{ minWidth: 92 }}>
    <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontSize: '0.64rem' }}>{label}</Typography>
    <Typography variant="body1" fontWeight={800} color={color || 'text.primary'} noWrap>{value}</Typography>
  </Box>
);

const ItemCard = ({ r, onOpen }) => {
  const theme = useTheme();
  const kids = r.children || [];
  const s = stockOf(r);
  const unit = r.unit_of_measure;
  const pct = s.received > 0 ? Math.min(100, (s.inStock / s.received) * 100) : 0;
  return (
    <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
      <Box
        onClick={() => onOpen(r.id)}
        sx={{ p: 2, cursor: 'pointer', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.03) } }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1.5}>
          <Stack direction="row" alignItems="center" spacing={1.25} flexWrap="wrap" useFlexGap>
            <Chip size="small" label={r.batch_code} sx={{ fontFamily: 'monospace', fontWeight: 800, bgcolor: alpha(theme.palette.primary.main, 0.12), color: 'primary.main', borderRadius: 1.5 }} />
            <Typography variant="subtitle1" fontWeight={800}>{r.item_name}</Typography>
            <Chip size="small" label={r.status_label} color={STATUS_COLOR[r.status] || 'default'} sx={{ fontWeight: 700 }} />
            {r.blocked && <Chip size="small" icon={<IconLock size={12} />} label="On hold" color="error" variant="outlined" sx={{ fontWeight: 700 }} />}
          </Stack>
          <Stack direction="row" spacing={3} alignItems="center" flexWrap="wrap" useFlexGap>
            <Figure label="Received" value={withUnit(s.received, unit)} />
            <Figure label="In stock" value={withUnit(s.inStock, unit)} color={s.inStock > 0 ? undefined : 'text.disabled'} />
            <Figure label="Sold" value={s.sold > 0 ? withUnit(s.sold, unit) : '—'} color={s.sold > 0 ? 'success.main' : 'text.disabled'} />
            {(s.disposed > 0 || s.transferred > 0) && <Figure label="Disposed / moved" value={withUnit(s.disposed + s.transferred, unit)} />}
          </Stack>
        </Stack>
        <LinearProgress variant="determinate" value={pct} sx={{ mt: 1.5, height: 6, borderRadius: 3, bgcolor: alpha(theme.palette.success.main, 0.18), '& .MuiLinearProgress-bar': { borderRadius: 3 } }} />
        <Stack direction="row" alignItems="center" spacing={2} mt={1.25} flexWrap="wrap" useFlexGap>
          <Stack direction="row" alignItems="center" spacing={0.5} sx={{ color: 'text.secondary' }}>
            <IconMapPin size={14} />
            <Typography variant="caption" fontWeight={600}>{r.location || 'No location set'}</Typography>
          </Stack>
          {(r.tags || []).map((t) => <TagChip key={t.id || t.name} tag={t} />)}
        </Stack>
      </Box>
      {kids.length > 0 && (
        <Box sx={{ borderTop: '1px solid', borderColor: 'divider', bgcolor: alpha(theme.palette.primary.main, 0.025) }}>
          <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ px: 2, pt: 1.25, display: 'block', textTransform: 'uppercase', letterSpacing: 0.5, fontSize: '0.64rem' }}>
            Split into {kids.length} group{kids.length > 1 ? 's' : ''}
          </Typography>
          <Stack divider={<Box sx={{ borderBottom: '1px solid', borderColor: 'divider' }} />}>
            {kids.map((c) => (
              <Stack
                key={c.id}
                direction="row"
                alignItems="center"
                spacing={1.25}
                onClick={() => onOpen(c.id)}
                sx={{ px: 2, py: 1, cursor: 'pointer', flexWrap: 'wrap', rowGap: 0.75, '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.05) } }}
              >
                <IconCornerDownRight size={15} color={theme.palette.text.disabled} />
                <Chip size="small" label={c.batch_code} sx={{ fontFamily: 'monospace', fontWeight: 700, bgcolor: alpha(theme.palette.secondary.main, 0.12), color: 'secondary.main', borderRadius: 1.5 }} />
                <Typography variant="body2" fontWeight={700} sx={{ minWidth: 80 }}>{withUnit(c.quantity, c.unit_of_measure)}</Typography>
                <Chip size="small" label={c.status_label} color={STATUS_COLOR[c.status] || 'default'} variant="outlined" sx={{ fontWeight: 700, height: 22 }} />
                {c.location && <Typography variant="caption" color="text.secondary">{c.location}</Typography>}
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>{(c.tags || []).map((t) => <TagChip key={t.id || t.name} tag={t} />)}</Box>
              </Stack>
            ))}
          </Stack>
        </Box>
      )}
    </Paper>
  );
};

/** Material tracking for one GRN: each received item's batch, stock, sold quantity, location, tags and split groups. */
const GrnMaterialTracking = ({ grnId }) => {
  const navigate = useNavigate();
  const theme = useTheme();
  const [lines, setLines] = useState(null);

  useEffect(() => {
    let alive = true;
    apiService.get('/warehouse/batches', { grnId, page: 1, pageSize: 200 })
      .then((res) => { if (alive) setLines((res?.data || []).flatMap((g) => g.lines || [])); })
      .catch(() => { if (alive) setLines([]); });
    return () => { alive = false; };
  }, [grnId]);

  const open = (id) => navigate(`/erp/warehouse/batch/${id}`);

  if (lines && lines.length === 0) return null;
  const receipt = lines?.[0]?.receipt_code;

  return (
    <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', mb: 2.5 }}>
      <Box sx={{ px: 2.5, py: 1.75, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <Box sx={{ width: 30, height: 30, borderRadius: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.12), color: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconBoxSeam size={17} /></Box>
          <Typography variant="subtitle1" fontWeight={800}>Material tracking</Typography>
          {receipt && <Chip size="small" variant="outlined" icon={<IconQrcode size={13} />} label={`Receipt ${receipt}`} sx={{ fontWeight: 700 }} />}
        </Stack>
        <Tooltip title="Open this GRN in Inventory (Material Tracking)">
          <Button size="small" endIcon={<IconArrowRight size={14} />} onClick={() => navigate(`/erp/warehouse?grnId=${grnId}&grn=${encodeURIComponent(lines?.[0]?.grn?.grn_number || '')}`)} sx={{ borderRadius: 2 }}>Open inventory</Button>
        </Tooltip>
      </Box>
      <Stack spacing={1.5} sx={{ p: 2 }}>
        {lines === null
          ? [0, 1].map((i) => <Skeleton key={i} variant="rounded" height={92} />)
          : lines.map((r) => <ItemCard key={r.id} r={r} onOpen={open} />)}
      </Stack>
    </Paper>
  );
};

export default GrnMaterialTracking;
