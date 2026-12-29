import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Box, CardContent, Typography, Button, Grid, Alert, CircularProgress,
  Stack, TextField, MenuItem, Autocomplete, IconButton, InputAdornment,
  Divider, Paper, Drawer, Chip, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import {
  IconArrowLeft, IconPlus, IconTrash, IconSettings, IconEdit,
  IconX, IconCheck, IconClock, IconUser, IconCurrencyDollar,
  IconCalendar, IconHammer, IconGripVertical,
  IconCertificate, IconUpload, IconFile,
} from '@tabler/icons-react';
import {
  DndContext, closestCenter, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import {
  SortableContext, verticalListSortingStrategy, useSortable, arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import PageContainer from '../../../components/container/PageContainer';
import apiService from '../../../services/api';
import { validatePhone, sanitizePhoneInput, PHONE_MAX_DIGITS, PHONE_PLACEHOLDER, PHONE_HELP_TEXT } from '../../../utils/phone';
import { useAuth } from '../../../context/AuthContext';
import { canChangeRecordStatus, formatStatusLabel } from '../../../utils/recordStatus';
import WorkTypesManageDialog from './WorkTypesManageDialog';
import TaskStatusSegments from './TaskStatusSegments';
import { PickupVehiclePicker } from '../fleet/VehiclePicker';
import DealRequirementsBanner from './DealRequirementsBanner';
import { baseCurrency } from '../../../utils/currency';

const WO_STATUS_OPTIONS = ['new', 'in_progress', 'completed', 'cancelled'];
// Role names (users.role.name in the DB) that can be assigned a work order task. Matched
// exactly by /users/assignees, so spelling and case must match the roles table.
const TASK_ASSIGNEE_ROLES = ['operations_manager', 'Operations Team', 'driver', 'Forklift Operator'];
const DURATION_UNITS = ['minutes', 'hours', 'days'];

const STATUS_COLOR = {
  not_started: 'default',
  in_progress: 'warning',
  completed: 'success',
  blocked: 'error',
};

let _cidCounter = 0;
const newCid = () => `cid-${Date.now()}-${++_cidCounter}`;

const emptyTask = () => ({
  _cid: newCid(),
  workTypeId: null,
  typeOfWork: '',
  expenses: [{ description: '', amount: '', evidencePath: '', evidenceFileName: '' }],
  durationValue: '',
  durationUnit: 'hours',
  startDate: '',
  endDate: '',
  assigneeIds: [],
  helperIds: [],
  vehicleId: null,
  origVehicleId: null,
  vehicleOverride: '',
  rentalLabours: [],
  rentalVehicles: [],
  status: 'not_started',
  notes: '',
});

const sumTaskExpenses = (task) => {
  if (!Array.isArray(task.expenses)) return 0;
  return task.expenses.reduce((s, e) => {
    const v = parseFloat(e.amount);
    return s + (Number.isFinite(v) ? v : 0);
  }, 0);
};

const taskHasBillableContent = (t) => {
  if (t.workTypeId || (t.typeOfWork && String(t.typeOfWork).trim())) return true;
  if (sumTaskExpenses(t) > 0) return true;
  if (t.durationValue || t.startDate || t.endDate || (t.assigneeIds && t.assigneeIds.length > 0)) return true;
  return false;
};

const SortableTaskRow = ({ task, idx, theme, getTaskLabel, getAssigneeName, STATUS_COLOR, openDrawer, removeTask }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task._cid });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.7 : 1,
    zIndex: isDragging ? 999 : undefined,
    position: isDragging ? 'relative' : undefined,
  };

  return (
    <TableRow
      ref={setNodeRef}
      style={style}
      hover
      sx={{ cursor: 'pointer', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.02) } }}
      onClick={() => openDrawer(idx)}
    >
      <TableCell sx={{ width: 28, pr: 0, cursor: 'grab', '&:active': { cursor: 'grabbing' } }}
        onClick={e => e.stopPropagation()}
        {...attributes}
        {...listeners}
      >
        <IconGripVertical size={15} style={{ opacity: 0.35, display: 'block' }} />
      </TableCell>
      <TableCell>
        <Box sx={{ width: 24, height: 24, borderRadius: 1, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 800 }}>
          {idx + 1}
        </Box>
      </TableCell>
      <TableCell>
        <Typography variant="body2" fontWeight={600}>{getTaskLabel(task)}</Typography>
        {task.notes && <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 200, display: 'block' }}>{task.notes}</Typography>}
      </TableCell>
      <TableCell>
        {getAssigneeName(task)
          ? <Stack direction="row" alignItems="center" spacing={0.5}><IconUser size={13} style={{ opacity: 0.4 }} /><Typography variant="body2">{getAssigneeName(task)}</Typography></Stack>
          : <Typography variant="body2" color="text.disabled">—</Typography>}
      </TableCell>
      <TableCell>
        {task.startDate || task.endDate ? (
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <IconCalendar size={13} style={{ opacity: 0.4 }} />
            <Typography variant="body2" fontSize="0.78rem">
              {task.startDate || '?'}{task.endDate ? ` → ${task.endDate}` : ''}
            </Typography>
          </Stack>
        ) : <Typography variant="body2" color="text.disabled">—</Typography>}
      </TableCell>
      <TableCell>
        {sumTaskExpenses(task) > 0
          ? (
            <Stack spacing={0.25}>
              <Stack direction="row" alignItems="center" spacing={0.5}>
                <IconCurrencyDollar size={13} style={{ opacity: 0.4 }} />
                <Typography variant="body2" fontWeight={600}>{baseCurrency()} {sumTaskExpenses(task).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography>
              </Stack>
              {(task.expenses || []).filter(e => e.amount !== '' && Number.isFinite(parseFloat(e.amount))).length > 1 && (
                <Typography variant="caption" color="text.secondary">{task.expenses.filter(e => e.amount !== '' && Number.isFinite(parseFloat(e.amount))).length} lines</Typography>
              )}
            </Stack>
          )
          : <Typography variant="body2" color="text.disabled">—</Typography>}
      </TableCell>
      <TableCell>
        <Chip
          label={(task.status || 'not_started').replace(/_/g, ' ')}
          size="small"
          color={STATUS_COLOR[task.status] || 'default'}
          sx={{ fontWeight: 600, fontSize: '0.68rem' }}
        />
      </TableCell>
      <TableCell align="right" onClick={e => e.stopPropagation()}>
        <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
          <Tooltip title="Edit task">
            <IconButton size="small" onClick={() => openDrawer(idx)} sx={{ borderRadius: 1.5 }}>
              <IconEdit size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Remove task">
            <IconButton size="small" onClick={() => removeTask(idx)} color="error" sx={{ borderRadius: 1.5 }}>
              <IconTrash size={14} />
            </IconButton>
          </Tooltip>
        </Stack>
      </TableCell>
    </TableRow>
  );
};

const WorkOrderForm = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const theme = useTheme();
  const isEdit = Boolean(id);
  const quotationIdFromUrl = searchParams.get('quotationId')
    ? parseInt(searchParams.get('quotationId'), 10)
    : null;
  const purchaseOrderIdFromUrl = searchParams.get('purchaseOrderId')
    ? parseInt(searchParams.get('purchaseOrderId'), 10)
    : null;
  const { hasPermission, user } = useAuth();
  const canChangeStatus = canChangeRecordStatus(user, hasPermission);

  const [loading, setLoading] = useState(isEdit || Boolean(quotationIdFromUrl) || Boolean(purchaseOrderIdFromUrl));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [users, setUsers] = useState([]);
  const [deals, setDeals] = useState([]);
  const [workTypes, setWorkTypes] = useState([]);
  const [manageTypesOpen, setManageTypesOpen] = useState(false);
  const defaultTaskSeeded = useRef(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTaskIdx, setDrawerTaskIdx] = useState(null);
  const [drawerTask, setDrawerTask] = useState(null);
  // Pickup and delivery tasks are driver jobs: the assignee list is drivers only.
  const DRIVER_TASK_RE = /pickup|delivery/i;
  const isDriverTask = !!drawerTask && (
    DRIVER_TASK_RE.test(drawerTask.typeOfWork || '')
    || DRIVER_TASK_RE.test(workTypes.find(wt => wt.id === drawerTask.workTypeId)?.name || '')
  );

  // Collection-details guard
  const [dealCollection, setDealCollection] = useState({ pickup_location: '', pickup_contact_name: '', pickup_contact_number: '' });
  // WDS / certificate requirements on the currently selected deal — surfaced in a banner
  // so Operations sees them while creating/editing the work order, not only after.
  const [dealRequirements, setDealRequirements] = useState({ wds_required: false, certificate_required: false, required_certificate_types: [] });
  const [createdId, setCreatedId] = useState(null);
  const [collectionDialog, setCollectionDialog] = useState(false);
  const [collectionFields, setCollectionFields] = useState({ pickup_location: '', pickup_contact_name: '', pickup_contact_number: '' });
  const [collectionSaving, setCollectionSaving] = useState(false);
  const [collectionError, setCollectionError] = useState('');
  // Surfaced under the field itself so the driver's number is fixed before saving.
  const collectionPhoneError = validatePhone(collectionFields.pickup_contact_number, { label: 'Contact number' });
  const pendingDriverId = useRef(null);

  // Task evidence files (only meaningful for tasks that already have an id, i.e. already saved)
  const [drawerFiles, setDrawerFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesError, setFilesError] = useState('');
  const [uploadingFiles, setUploadingFiles] = useState(false);
  // Link evidence file to certificate request
  const [linkDialogFile, setLinkDialogFile] = useState(null);
  const [certRequests, setCertRequests] = useState([]);
  const [certRequestsLoading, setCertRequestsLoading] = useState(false);
  const [selectedCertRequestId, setSelectedCertRequestId] = useState(null);
  const [linkSaving, setLinkSaving] = useState(false);
  const [linkError, setLinkError] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setForm(f => {
      const oldIdx = f.tasks.findIndex(t => t._cid === active.id);
      const newIdx = f.tasks.findIndex(t => t._cid === over.id);
      if (oldIdx === -1 || newIdx === -1) return f;
      return { ...f, tasks: arrayMove(f.tasks, oldIdx, newIdx) };
    });
  };

  const [form, setForm] = useState({
    dealId: searchParams.get('dealId') ? parseInt(searchParams.get('dealId'), 10) : null,
    title: '',
    notes: '',
    status: 'new',
    tasks: [],
  });

  const fetchUsers = useCallback(async () => {
    try {
      const res = await apiService.getAssignees({ roles: TASK_ASSIGNEE_ROLES.join(',') });
      if (res.success) {
        setUsers(Array.isArray(res.data) ? res.data : res.data?.items || []);
      }
    } catch (err) { console.error(err); }
  }, []);

  const fetchDeals = useCallback(async () => {
    try {
      const res = await apiService.getDeals({ pageSize: 500 });
      if (res.success) setDeals(Array.isArray(res.data) ? res.data : res.data?.items || []);
    } catch (err) { console.error(err); }
  }, []);

  const fetchWorkTypes = useCallback(async () => {
    try {
      const res = await apiService.getWorkTypes({});
      if (res.success) setWorkTypes(Array.isArray(res.data) ? res.data : []);
    } catch (err) { console.error(err); }
  }, []);

  const parseDuration = (raw) => {
    if (!raw) return { durationValue: '', durationUnit: 'hours' };
    const match = raw.match(/^(\d+(?:\.\d+)?)\s*(minutes?|hours?|days?)$/i);
    if (match) {
      const normalized = ['minutes', 'hours', 'days'].find(u => u.startsWith(match[2].toLowerCase().replace(/s$/, ''))) || 'hours';
      return { durationValue: match[1], durationUnit: normalized };
    }
    return { durationValue: raw, durationUnit: 'hours' };
  };

  const fetchWorkOrder = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const res = await apiService.getWorkOrder(id);
      if (res.success) {
        const wo = res.data;
        setForm({
          dealId: wo.deal_id || null,
          title: wo.title || '',
          notes: wo.notes || '',
          status: wo.status || 'new',
          tasks: (wo.tasks || []).map(t => {
            const dur = parseDuration(t.estimated_duration);
            const expRows = (t.expenses && t.expenses.length > 0)
              ? t.expenses.map(e => ({
                description: e.description || '',
                amount: e.amount != null ? String(e.amount) : '',
                evidencePath: e.evidence_path || '',
                evidenceFileName: e.evidence_file_name || '',
              }))
              : (t.expense != null ? [{ description: '', amount: String(t.expense) }] : [{ description: '', amount: '' }]);
            return {
              _cid: `db-${t.id}`,
              id: t.id,
              workTypeId: t.work_type_id || null,
              typeOfWork: t.type_of_work || t.workType?.name || '',
              expenses: expRows,
              durationValue: dur.durationValue,
              durationUnit: dur.durationUnit,
              startDate: t.start_date || '',
              endDate: t.end_date || '',
              // One driver per task (role "driver"); everyone else on the task is a helper under that driver.
              assigneeIds: (() => {
                const rows = Array.isArray(t.assigneeRows) ? t.assigneeRows : [];
                const d = rows.find(r => r.role !== 'helper')?.user_id || t.assigned_to || (Array.isArray(t.assignees) && t.assignees[0]?.id) || null;
                return d ? [d] : [];
              })(),
              helperIds: (() => {
                const rows = Array.isArray(t.assigneeRows) ? t.assigneeRows : [];
                if (rows.length) return rows.filter(r => r.role === 'helper').map(r => r.user_id);
                const all = Array.isArray(t.assignees) ? t.assignees.map(u => u.id) : [];
                return all.filter(uid => uid !== t.assigned_to);
              })(),
              vehicleId: t.vehicle_id || null,
              origVehicleId: t.vehicle_id || null,
              vehicleOverride: '',
              rentalLabours: Array.isArray(t.rental_labours) ? t.rental_labours : [],
              rentalVehicles: Array.isArray(t.rental_vehicles) ? t.rental_vehicles : [],
              status: t.status || 'not_started',
              notes: t.notes || '',
              files: Array.isArray(t.files) ? t.files : [],
            };
          }),
        });
      }
    } catch (err) {
      setError(err.message || 'Failed to load work order');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (isEdit) return;
    if (!quotationIdFromUrl && !purchaseOrderIdFromUrl) {
      navigate('/erp/work-orders', { replace: true, state: { error: 'Work orders must be created from a service order or purchase order.' } });
      return;
    }
    if (quotationIdFromUrl) {
      (async () => {
        try {
          setLoading(true);
          const res = await apiService.getQuotation(quotationIdFromUrl);
          if (res.success) {
            const q = res.data;
            const existingWo = q.workOrder || q.work_order;
            if (existingWo?.id) {
              navigate(`/erp/work-orders/view/${existingWo.id}`, { replace: true });
              return;
            }
            setForm((prev) => ({
              ...prev,
              dealId: q.deal_id ?? q.deal?.id ?? prev.dealId,
            }));
          }
        } catch (err) {
          setError(err.message || 'Failed to load quotation');
        } finally {
          setLoading(false);
        }
      })();
      return;
    }
    if (purchaseOrderIdFromUrl) {
      (async () => {
        try {
          setLoading(true);
          const res = await apiService.getPurchaseOrder(purchaseOrderIdFromUrl);
          if (res.success) {
            const po = res.data;
            const existingWo = po.sourceWorkOrder || po.source_work_order;
            if (existingWo?.id) {
              navigate(`/erp/work-orders/view/${existingWo.id}`, { replace: true });
              return;
            }
            setForm((prev) => ({
              ...prev,
              dealId: po.deal_id ?? po.deal?.id ?? prev.dealId,
            }));
          }
        } catch (err) {
          setError(err.message || 'Failed to load purchase order');
        } finally {
          setLoading(false);
        }
      })();
    }
  }, [isEdit, quotationIdFromUrl, purchaseOrderIdFromUrl, navigate]);

  useEffect(() => {
    fetchUsers();
    fetchDeals();
    fetchWorkTypes();
    if (isEdit) fetchWorkOrder();
  }, [fetchUsers, fetchDeals, fetchWorkTypes, fetchWorkOrder, isEdit]);

  useEffect(() => {
    if (!form.dealId) {
      setDealCollection({ pickup_location: '', pickup_contact_name: '', pickup_contact_number: '' });
      setDealRequirements({ wds_required: false, certificate_required: false, required_certificate_types: [] });
      return;
    }
    apiService.getDeal(form.dealId).then(res => {
      if (res?.success && res.data) {
        const d = res.data;
        setDealCollection({
          pickup_location: d.pickup_location || '',
          pickup_contact_name: d.pickup_contact_name || '',
          pickup_contact_number: d.pickup_contact_number || '',
        });
        setDealRequirements({
          wds_required: Boolean(d.wds_required),
          certificate_required: Boolean(d.certificate_required),
          required_certificate_types: Array.isArray(d.required_certificate_types) ? d.required_certificate_types : [],
        });
      }
    }).catch(() => {});
  }, [form.dealId]);

  useEffect(() => {
    if (isEdit || defaultTaskSeeded.current || workTypes.length === 0) return;
    const defaults = workTypes.filter(w => w.is_default || w.isDefault);
    if (defaults.length === 0) return;
    setForm(f => {
      if (f.tasks.length > 0) return f;
      defaultTaskSeeded.current = true;
      return {
        ...f,
        tasks: defaults.map(wt => ({
          ...emptyTask(),
          workTypeId: wt.id,
          typeOfWork: wt.name || '',
        })),
      };
    });
  }, [workTypes, isEdit]);

  const setField = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const openDrawer = (idx) => {
    const task = idx === 'new' ? emptyTask() : { ...form.tasks[idx] };
    setDrawerTaskIdx(idx);
    setDrawerTask(task);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setDrawerTaskIdx(null);
    setDrawerTask(null);
  };

  const setDrawerField = (field, value) => setDrawerTask(t => ({ ...t, [field]: value }));

  // Load evidence files for the task currently open in the drawer — only possible once the
  // task has a real id (i.e. the work order and this task were already saved).
  useEffect(() => {
    if (!drawerOpen || !drawerTask?.id || !id) {
      setDrawerFiles([]);
      return;
    }
    (async () => {
      try {
        setFilesLoading(true);
        setFilesError('');
        const res = await apiService.listWorkOrderTaskFiles(id, drawerTask.id);
        if (res.success) setDrawerFiles(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        setFilesError(err.message || 'Failed to load evidence files');
      } finally {
        setFilesLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerOpen, drawerTask?.id, id]);

  const handleUploadEvidence = async (fileList) => {
    if (!fileList || fileList.length === 0 || !drawerTask?.id || !id) return;
    try {
      setUploadingFiles(true);
      setFilesError('');
      await apiService.uploadWorkOrderTaskFiles(id, drawerTask.id, fileList);
      const res = await apiService.listWorkOrderTaskFiles(id, drawerTask.id);
      if (res.success) setDrawerFiles(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setFilesError(err.message || 'Upload failed');
    } finally {
      setUploadingFiles(false);
    }
  };

  const handleDeleteEvidence = async (fileId) => {
    if (!drawerTask?.id || !id) return;
    try {
      setFilesError('');
      await apiService.deleteWorkOrderTaskFile(id, drawerTask.id, fileId);
      setDrawerFiles(prev => prev.filter(f => f.id !== fileId));
    } catch (err) {
      setFilesError(err.message || 'Failed to delete file');
    }
  };

  const openLinkCertificateDialog = async (file) => {
    setLinkDialogFile(file);
    setSelectedCertRequestId(null);
    setLinkError('');
    setCertRequests([]);
    if (!form.dealId) return;
    try {
      setCertRequestsLoading(true);
      const res = await apiService.getCertificateRequests({ dealId: form.dealId, pageSize: 100 });
      const all = Array.isArray(res.data) ? res.data : res.data?.items || [];
      setCertRequests(all);
    } catch (err) {
      setLinkError(err.message || 'Failed to load certificate requests');
    } finally {
      setCertRequestsLoading(false);
    }
  };

  const closeLinkCertificateDialog = () => {
    setLinkDialogFile(null);
    setCertRequests([]);
    setSelectedCertRequestId(null);
    setLinkError('');
  };

  const confirmLinkCertificate = async () => {
    if (!linkDialogFile || !selectedCertRequestId || !drawerTask?.id || !id) return;
    try {
      setLinkSaving(true);
      setLinkError('');
      await apiService.linkWorkOrderTaskFileToCertificate(id, drawerTask.id, linkDialogFile.id, selectedCertRequestId);
      closeLinkCertificateDialog();
    } catch (err) {
      setLinkError(err.message || 'Failed to link evidence to certificate');
    } finally {
      setLinkSaving(false);
    }
  };

  const isImageEvidence = (f) => /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(f.image_url || f.original_name || '');

  const setDrawerExpenseRow = (idx, field, value) => {
    setDrawerTask(t => {
      const expenses = [...(t.expenses || [{ description: '', amount: '', evidencePath: '', evidenceFileName: '' }])];
      expenses[idx] = { ...expenses[idx], [field]: value };
      return { ...t, expenses };
    });
  };

  const addDrawerExpenseRow = () => {
    setDrawerTask(t => ({ ...t, expenses: [...(t.expenses || []), { description: '', amount: '', evidencePath: '', evidenceFileName: '' }] }));
  };

  const removeDrawerExpenseRow = (idx) => {
    setDrawerTask(t => {
      const expenses = (t.expenses || []).filter((_, i) => i !== idx);
      return { ...t, expenses: expenses.length ? expenses : [{ description: '', amount: '', evidencePath: '', evidenceFileName: '' }] };
    });
  };

  const uploadExpenseEvidence = async (ei, file) => {
    if (!file) return;
    try {
      const res = await apiService.uploadExpenseEvidence(file);
      if (res.success) {
        setDrawerExpenseRow(ei, 'evidencePath', res.data.path);
        setDrawerExpenseRow(ei, 'evidenceFileName', res.data.fileName || file.name);
      }
    } catch (err) {
      setError(err.message || 'Evidence upload failed');
    }
  };

  const setDrawerWorkType = (workTypeId) => {
    const wt = workTypes.find(w => w.id === workTypeId);
    setDrawerTask(t => ({
      ...t,
      workTypeId: workTypeId || null,
      typeOfWork: wt ? wt.name : workTypeId ? '' : t.typeOfWork,
    }));
  };

  const collectionComplete = () =>
    !!(dealCollection.pickup_location || dealCollection.pickup_contact_name || dealCollection.pickup_contact_number);

  const handleAssigneesChange = (_, selectedUser) => {
    const selectedUsers = selectedUser ? [selectedUser] : [];
    // A driver cannot also be a helper on the same task.
    setDrawerField('helperIds', (drawerTask?.helperIds || []).filter(uid => uid !== selectedUser?.id));
    const hasDriver = (selectedUsers || []).some(u => u?.role?.name === 'driver');
    if (hasDriver && !collectionComplete()) {
      pendingDriverId.current = (selectedUsers || []).map(u => u.id);
      setCollectionFields({ ...dealCollection });
      setCollectionError('');
      setCollectionDialog(true);
    } else {
      setDrawerField('assigneeIds', (selectedUsers || []).map(u => u.id));
    }
  };

  const saveCollectionDetails = async () => {
    if (!collectionFields.pickup_location && !collectionFields.pickup_contact_name && !collectionFields.pickup_contact_number) {
      setCollectionError('Fill in at least one collection detail (Maps link, contact name, or phone number)');
      return;
    }
    const phoneError = validatePhone(collectionFields.pickup_contact_number, { label: 'Contact number' });
    if (phoneError) {
      setCollectionError(phoneError);
      return;
    }
    if (!form.dealId) {
      setCollectionError('No deal linked to this work order — link a deal first');
      return;
    }
    try {
      setCollectionSaving(true);
      setCollectionError('');
      await apiService.updateDealCollectionDetails(form.dealId, {
        pickupLocation: collectionFields.pickup_location,
        pickupContactName: collectionFields.pickup_contact_name,
        pickupContactNumber: collectionFields.pickup_contact_number,
      });
      setDealCollection({ ...collectionFields });
      setDrawerField('assigneeIds', Array.isArray(pendingDriverId.current) ? pendingDriverId.current : (pendingDriverId.current ? [pendingDriverId.current] : []));
      pendingDriverId.current = null;
      setCollectionDialog(false);
    } catch (err) {
      setCollectionError(err.message || 'Failed to save collection details');
    } finally {
      setCollectionSaving(false);
    }
  };

  const saveDrawerTask = () => {
    const assignedUsers = (drawerTask?.assigneeIds || []).map(uid => users.find(u => u.id === uid)).filter(Boolean);
    if (assignedUsers.some(u => u?.role?.name === 'driver') && !collectionComplete()) {
      setError('Collection details are required before assigning a driver. Please add them to the linked deal.');
      return;
    }
    setForm(f => {
      const tasks = [...f.tasks];
      if (drawerTaskIdx === 'new') {
        tasks.push(drawerTask);
      } else {
        tasks[drawerTaskIdx] = drawerTask;
      }
      return { ...f, tasks };
    });
    closeDrawer();
  };

  const removeTask = (idx) => {
    setForm(f => ({ ...f, tasks: f.tasks.filter((_, i) => i !== idx) }));
  };

  const handleSubmit = async () => {
    setError('');
    setSaving(true);
    try {
      const payload = {
        dealId: form.dealId || null,
        quotationId: !isEdit && quotationIdFromUrl ? quotationIdFromUrl : undefined,
        purchaseOrderId: !isEdit && purchaseOrderIdFromUrl ? purchaseOrderIdFromUrl : undefined,
        title: form.title || null,
        notes: form.notes || null,
        ...(canChangeStatus ? { status: form.status } : {}),
        tasks: form.tasks
          .filter(t => taskHasBillableContent(t))
          .map(t => ({
            id: t.id || undefined,
            workTypeId: t.workTypeId || null,
            typeOfWork: t.workTypeId ? null : (t.typeOfWork || null),
            expenses: (t.expenses || [])
              .filter(e => e.amount !== '' && Number.isFinite(parseFloat(e.amount)))
              .map(e => ({
                description: e.description?.trim() || null,
                amount: parseFloat(e.amount),
                evidencePath: e.evidencePath || null,
                evidenceFileName: e.evidenceFileName || null,
              })),
            estimatedDuration: t.durationValue ? `${t.durationValue} ${t.durationUnit}` : null,
            startDate: t.startDate || null,
            endDate: t.endDate || null,
            assigneeIds: (t.assigneeIds || []).slice(0, 1),
            helperIds: t.helperIds || [],
            rentalLabours: (t.rentalLabours || []).filter(r => (r.name || '').trim()),
            rentalVehicles: (t.rentalVehicles || []).filter(r => (r.description || '').trim()),
            status: t.status || 'not_started',
            notes: t.notes || null,
          })),
      };
      const billable = form.tasks.filter(t => taskHasBillableContent(t));

      const targetId = isEdit ? id : createdId;
      let woId = targetId;
      if (targetId) {
        await apiService.updateWorkOrder(targetId, payload);
      } else {
        const created = await apiService.createWorkOrder(payload);
        woId = created?.data?.id;
        setCreatedId(woId || null);
      }

      // A fleet vehicle is booked through the same check as "Assign to driver" (double bookings, papers, licence).
      if (woId && billable.some(t => (t.vehicleId || null) !== (t.origVehicleId || null))) {
        const saved = await apiService.getWorkOrder(woId);
        const savedTasks = [...(saved?.data?.tasks || [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id);
        const failures = [];
        for (let i = 0; i < billable.length; i += 1) {
          const t = billable[i];
          const st = savedTasks[i];
          if (!st || (t.vehicleId || null) === (t.origVehicleId || null)) continue;
          try {
            await apiService.updateWorkOrderTaskAssignment(woId, st.id, (t.assigneeIds || [])[0] || null, { vehicleId: t.vehicleId || null, overrideReason: t.vehicleOverride || undefined });
          } catch (e) {
            failures.push(`Task ${i + 1}: ${e.message}`);
          }
        }
        if (failures.length) {
          setError(`The work order was saved, but the vehicle was not booked. ${failures.join(' ')} Fix it below and save again.`);
          if (!isEdit) navigate(`/erp/work-orders/edit/${woId}`, { replace: true });
          return;
        }
      }
      navigate(isEdit ? `/erp/work-orders/view/${id}` : '/erp/work-orders');
    } catch (err) {
      setError(err.message || 'Failed to save work order');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <PageContainer title="Work Order">
        <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
          <CircularProgress />
        </Box>
      </PageContainer>
    );
  }

  const selectedDeal = deals.find(d => d.id === form.dealId) || null;

  const getTaskLabel = (task) => {
    if (task.workTypeId) return workTypes.find(w => w.id === task.workTypeId)?.name || task.typeOfWork || 'Task';
    return task.typeOfWork || 'Untitled task';
  };

  const getAssigneeName = (task) => {
    const names = (task.assigneeIds || [])
      .map(uid => users.find(u => u.id === uid))
      .filter(Boolean)
      .map(u => `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email);
    const helpers = (task.helperIds || []).length;
    return names.length > 0 ? `${names.join(', ')}${helpers ? ` +${helpers} helper${helpers > 1 ? 's' : ''}` : ''}` : null;
  };

  return (
    <PageContainer title={isEdit ? 'Edit Work Order' : 'New Work Order'}>
      <Box sx={{ maxWidth: 860, mx: 'auto', px: { xs: 1, sm: 2 }, pb: 4 }}>
        {/* Header */}
        <Stack direction="row" alignItems="center" spacing={2} mb={3}>
          <IconButton
            onClick={() => form.dealId ? navigate(`/erp/deals/view/${form.dealId}`) : navigate('/erp/work-orders')}
            sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}
          >
            <IconArrowLeft size={18} />
          </IconButton>
          <Box>
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Box sx={{ width: 32, height: 32, borderRadius: 2, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <IconHammer size={18} />
              </Box>
              <Typography variant="h4" fontWeight={800}>
                {isEdit ? 'Edit Work Order' : 'New Work Order'}
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary" ml={6}>
              {isEdit ? 'Update work order details and tasks' : 'Create a work order with tasks for a deal'}
            </Typography>
          </Box>
        </Stack>

        {error && <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

        <DealRequirementsBanner deal={dealRequirements} />

        {/* Overview card */}
        <Paper variant="outlined" sx={{ borderRadius: 3, mb: 3, overflow: 'hidden' }}>
          <Box sx={{ px: 3, py: 2, bgcolor: alpha(theme.palette.primary.main, 0.03), borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography variant="subtitle2" fontWeight={700} color="text.secondary" textTransform="uppercase" letterSpacing={0.8} fontSize="0.7rem">
              Work Order Details
            </Typography>
          </Box>
          <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12 }}>
                <Autocomplete
                  options={deals}
                  getOptionLabel={d => `${d.deal_number || d.id} — ${d.title || ''}`}
                  value={selectedDeal}
                  onChange={(_, v) => setField('dealId', v?.id || null)}
                  renderInput={params => (
                    <TextField {...params} label="Deal" placeholder="Select deal" sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 8 }}>
                <TextField
                  fullWidth
                  label="Title"
                  value={form.title}
                  onChange={e => setField('title', e.target.value)}
                  placeholder="e.g. Site clearance work order"
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                {canChangeStatus ? (
                  <TextField
                    select
                    fullWidth
                    label="Status"
                    value={form.status}
                    onChange={e => setField('status', e.target.value)}
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  >
                    {WO_STATUS_OPTIONS.map(s => (
                      <MenuItem key={s} value={s}>{s.replace(/_/g, ' ')}</MenuItem>
                    ))}
                  </TextField>
                ) : (
                  <TextField
                    fullWidth
                    label="Status"
                    value={formatStatusLabel(form.status)}
                    disabled
                    helperText="Only managers can change work order status"
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                )}
              </Grid>
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  multiline
                  rows={2}
                  label="Notes"
                  value={form.notes}
                  onChange={e => setField('notes', e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
              </Grid>
            </Grid>
          </CardContent>
        </Paper>

        {/* Tasks card */}
        <Paper variant="outlined" sx={{ borderRadius: 3, mb: 3, overflow: 'hidden' }}>
          <Box sx={{ px: 3, py: 2, bgcolor: alpha(theme.palette.primary.main, 0.03), borderBottom: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Typography variant="subtitle2" fontWeight={700} color="text.secondary" textTransform="uppercase" letterSpacing={0.8} fontSize="0.7rem">
                Tasks
              </Typography>
              {form.tasks.length > 0 && (
                <Chip label={form.tasks.length} size="small" color="primary" sx={{ height: 18, fontSize: '0.68rem', fontWeight: 700 }} />
              )}
            </Stack>
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<IconSettings size={15} />}
                onClick={() => setManageTypesOpen(true)}
                sx={{ borderRadius: 2, fontSize: '0.75rem' }}
              >
                Manage types
              </Button>
              <Button
                size="small"
                variant="contained"
                startIcon={<IconPlus size={15} />}
                onClick={() => openDrawer('new')}
                sx={{ borderRadius: 2, fontSize: '0.75rem' }}
              >
                Add task
              </Button>
            </Stack>
          </Box>

          {form.tasks.length === 0 ? (
            <Box
              onClick={() => openDrawer('new')}
              sx={{
                py: 5, px: 3, textAlign: 'center', cursor: 'pointer',
                '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.03) },
                transition: 'background 0.15s',
              }}
            >
              <Box sx={{ width: 44, height: 44, borderRadius: '50%', bgcolor: alpha(theme.palette.primary.main, 0.08), color: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 1.5 }}>
                <IconPlus size={22} />
              </Box>
              <Typography variant="body2" fontWeight={600} color="primary.main">Add your first task</Typography>
              <Typography variant="caption" color="text.secondary">Click to add a task to this work order</Typography>
            </Box>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={form.tasks.map(t => t._cid)} strategy={verticalListSortingStrategy}>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ bgcolor: alpha(theme.palette.background.default, 0.8) }}>
                        <TableCell sx={{ width: 20, p: 0 }} />
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5, width: 36 }}>#</TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Type of Work</TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Assigned To</TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Schedule</TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Expense</TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Status</TableCell>
                        <TableCell align="right" sx={{ width: 80 }} />
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {form.tasks.map((task, idx) => (
                        <SortableTaskRow
                          key={task._cid}
                          task={task}
                          idx={idx}
                          theme={theme}
                          getTaskLabel={getTaskLabel}
                          getAssigneeName={getAssigneeName}
                          STATUS_COLOR={STATUS_COLOR}
                          openDrawer={openDrawer}
                          removeTask={removeTask}
                        />
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </SortableContext>
            </DndContext>
          )}

          {form.tasks.length > 0 && (
            <Box sx={{ px: 3, py: 1.5, borderTop: '1px dashed', borderColor: 'divider' }}>
              <Button size="small" startIcon={<IconPlus size={14} />} onClick={() => openDrawer('new')} sx={{ borderRadius: 2, color: 'text.secondary', fontSize: '0.78rem' }}>
                Add another task
              </Button>
            </Box>
          )}
        </Paper>

        {/* Actions */}
        <Stack direction="row" spacing={2} justifyContent="flex-end">
          <Button
            variant="outlined"
            onClick={() => form.dealId ? navigate(`/erp/deals/view/${form.dealId}`) : navigate('/erp/work-orders')}
            sx={{ borderRadius: 2 }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={saving}
            sx={{ borderRadius: 2, px: 4 }}
          >
            {saving ? 'Saving...' : isEdit ? 'Update Work Order' : 'Create Work Order'}
          </Button>
        </Stack>
      </Box>

      {/* Task Drawer */}
      <Drawer
        anchor="right"
        open={drawerOpen}
        onClose={closeDrawer}
        PaperProps={{
          sx: {
            width: { xs: '100vw', sm: 480 },
            borderRadius: { sm: '16px 0 0 16px' },
            overflow: 'hidden',
          },
        }}
      >
        {drawerTask && (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Drawer header */}
            <Box sx={{ px: 3, py: 2.5, borderBottom: '1px solid', borderColor: 'divider', bgcolor: alpha(theme.palette.primary.main, 0.04), flexShrink: 0 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography variant="subtitle1" fontWeight={800}>
                    {drawerTaskIdx === 'new' ? 'Add Task' : `Edit Task ${drawerTaskIdx + 1}`}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">Fill in the task details below</Typography>
                </Box>
                <IconButton size="small" onClick={closeDrawer} sx={{ borderRadius: 1.5 }}>
                  <IconX size={18} />
                </IconButton>
              </Stack>
            </Box>

            {/* Drawer body */}
            <Box sx={{ flex: 1, overflowY: 'auto', p: 3 }}>
              <Stack spacing={3}>
                {/* Type & effort */}
                <Box>
                  <Typography variant="overline" color="text.secondary" fontSize="0.65rem" letterSpacing={1} display="block" mb={1.5}>
                    Type & Effort
                  </Typography>
                  <Stack spacing={2}>
                    <Stack direction="row" spacing={1} alignItems="flex-start">
                      <TextField
                        select
                        fullWidth
                        label="Type of work"
                        value={drawerTask.workTypeId ?? ''}
                        onChange={e => setDrawerWorkType(e.target.value === '' ? null : Number(e.target.value))}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      >
                        <MenuItem value=""><em>Select type</em></MenuItem>
                        {workTypes.map(wt => <MenuItem key={wt.id} value={wt.id}>{wt.name}</MenuItem>)}
                      </TextField>
                      <Tooltip title="Manage work types">
                        <IconButton onClick={() => setManageTypesOpen(true)} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, mt: 0.5 }}>
                          <IconSettings size={18} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                    {drawerTask.typeOfWork && !drawerTask.workTypeId && (
                      <Typography variant="caption" color="warning.main">Legacy label: {drawerTask.typeOfWork} — select a type to link it.</Typography>
                    )}
                    <Box>
                      <Typography variant="caption" color="text.secondary" fontWeight={600} display="block" mb={1}>
                        Expenses (one or more lines)
                      </Typography>
                      <Stack spacing={1.5}>
                        {(drawerTask.expenses || [{ description: '', amount: '' }]).map((row, ei) => (
                          <Stack key={ei} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'flex-start' }}>
                            <TextField
                              fullWidth
                              size="small"
                              label="Description"
                              value={row.description}
                              onChange={e => setDrawerExpenseRow(ei, 'description', e.target.value)}
                              placeholder="Optional"
                              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <TextField
                              size="small"
                              label="Amount"
                              type="number"
                              value={row.amount}
                              onChange={e => setDrawerExpenseRow(ei, 'amount', e.target.value)}
                              inputProps={{ min: 0, step: '0.01' }}
                              InputProps={{ startAdornment: <InputAdornment position="start">{baseCurrency()}</InputAdornment> }}
                              sx={{ minWidth: { sm: 160 }, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                            />
                            <Button
                              component="label"
                              size="small"
                              variant={row.evidencePath ? 'contained' : 'outlined'}
                              color={row.evidencePath ? 'success' : 'inherit'}
                              sx={{ borderRadius: 2, mt: { sm: 0.5 }, whiteSpace: 'nowrap' }}
                            >
                              {row.evidenceFileName ? row.evidenceFileName.slice(0, 12) + (row.evidenceFileName.length > 12 ? '…' : '') : 'Evidence'}
                              <input type="file" hidden accept="image/*,.pdf" onChange={e => { if (e.target.files?.[0]) uploadExpenseEvidence(ei, e.target.files[0]); e.target.value = ''; }} />
                            </Button>
                            {(drawerTask.expenses || []).length > 1 && (
                              <IconButton size="small" color="error" onClick={() => removeDrawerExpenseRow(ei)} sx={{ mt: { sm: 0.5 } }}>
                                <IconTrash size={16} />
                              </IconButton>
                            )}
                          </Stack>
                        ))}
                        <Button size="small" startIcon={<IconPlus size={14} />} onClick={addDrawerExpenseRow} sx={{ alignSelf: 'flex-start', borderRadius: 2 }}>
                          Add expense line
                        </Button>
                      </Stack>
                    </Box>
                    <Stack direction="row" spacing={1.5}>
                      <TextField
                        fullWidth
                        label="Duration"
                        type="number"
                        value={drawerTask.durationValue}
                        onChange={e => setDrawerField('durationValue', e.target.value)}
                        inputProps={{ min: 0 }}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      />
                      <TextField
                        select
                        label="Unit"
                        value={drawerTask.durationUnit}
                        onChange={e => setDrawerField('durationUnit', e.target.value)}
                        sx={{ width: 120, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      >
                        {DURATION_UNITS.map(u => <MenuItem key={u} value={u}>{u}</MenuItem>)}
                      </TextField>
                    </Stack>
                  </Stack>
                </Box>

                <Divider />

                {/* Schedule */}
                <Box>
                  <Typography variant="overline" color="text.secondary" fontSize="0.65rem" letterSpacing={1} display="block" mb={1.5}>
                    Schedule
                  </Typography>
                  <Stack direction="row" spacing={1.5}>
                    <TextField
                      fullWidth
                      label="Start date"
                      type="date"
                      value={drawerTask.startDate}
                      onChange={e => setDrawerField('startDate', e.target.value)}
                      InputLabelProps={{ shrink: true }}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                    <TextField
                      fullWidth
                      label="End date"
                      type="date"
                      value={drawerTask.endDate}
                      onChange={e => setDrawerField('endDate', e.target.value)}
                      InputLabelProps={{ shrink: true }}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                  </Stack>
                </Box>

                <Divider />

                {/* Assignment & status — pickup and delivery tasks are assigned to drivers only */}
                <Box>
                  <Typography variant="overline" color="text.secondary" fontSize="0.65rem" letterSpacing={1} display="block" mb={1.5}>
                    Assignment & Status
                  </Typography>
                  <Stack spacing={2}>
                    <Autocomplete
                      options={isDriverTask
                        ? users.filter(u => u.role?.name === 'driver')
                        : users}
                      getOptionLabel={u => {
                        const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email || '';
                        const role = u.role?.display_name || '';
                        return role && name ? `${name} (${role})` : name;
                      }}
                      isOptionEqualToValue={(a, b) => a.id === b.id}
                      value={(drawerTask.assigneeIds || []).map(uid => users.find(u => u.id === uid)).filter(Boolean)[0] || null}
                      onChange={handleAssigneesChange}
                      renderInput={params => (
                        <TextField {...params} label={isDriverTask ? 'Driver (one per task)' : 'Assigned to (one per task)'} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
                      )}
                    />
                    <Autocomplete
                      multiple
                      options={users.filter(u => !(drawerTask.assigneeIds || []).includes(u.id))}
                      getOptionLabel={u => {
                        const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email || '';
                        const role = u.role?.display_name || '';
                        return role && name ? `${name} (${role})` : name;
                      }}
                      isOptionEqualToValue={(a, b) => a.id === b.id}
                      value={(drawerTask.helperIds || []).map(uid => users.find(u => u.id === uid)).filter(Boolean)}
                      onChange={(_, sel) => setDrawerField('helperIds', (sel || []).map(u => u.id))}
                      renderInput={params => (
                        <TextField {...params} label="Helpers (any number, work under the driver)" sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
                      )}
                    />
                    {(() => {
                      const assignedUsers = (drawerTask.assigneeIds || []).map(uid => users.find(u => u.id === uid)).filter(Boolean);
                      const anyDriver = assignedUsers.some(u => u?.role?.name === 'driver');
                      if (!anyDriver) return null;
                      return !collectionComplete() ? (
                        <Alert
                          severity="warning"
                          sx={{ borderRadius: 2, py: 0.5 }}
                          action={
                            <Button
                              size="small"
                              color="warning"
                              onClick={() => {
                                setCollectionFields({ ...dealCollection });
                                setCollectionError('');
                                pendingDriverId.current = drawerTask.assigneeIds || [];
                                setCollectionDialog(true);
                              }}
                            >
                              Add now
                            </Button>
                          }
                        >
                          No collection details on the linked deal. The driver won't see a Maps link or contact info.
                        </Alert>
                      ) : (
                        <Alert severity="success" sx={{ borderRadius: 2, py: 0.5 }}>
                          Collection details are set — driver will see Maps link and contact info.
                        </Alert>
                      );
                    })()}
                    <PickupVehiclePicker
                      value={drawerTask.vehicleId}
                      date={drawerTask.startDate || new Date().toISOString().slice(0, 10)}
                      driverId={(drawerTask.assigneeIds || [])[0]}
                      overrideReason={drawerTask.vehicleOverride}
                      onOverrideChange={v => setDrawerField('vehicleOverride', v)}
                      onChange={vid => setDrawerField('vehicleId', vid)}
                    />
                    <Box>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={0.75}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          Rental vehicles (not in the fleet)
                        </Typography>
                        <Button size="small" onClick={() => setDrawerField('rentalVehicles', [...(drawerTask.rentalVehicles || []), { description: '', plate: '', supplier: '' }])}>Add rental vehicle</Button>
                      </Stack>
                      {(drawerTask.rentalVehicles || []).map((r, i) => (
                        <Box key={i} sx={{ p: 1.25, mb: 1, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                          <TextField size="small" fullWidth sx={{ mb: 1 }} label="Vehicle (e.g. 3-ton pickup)" value={r.description || ''} onChange={e => setDrawerField('rentalVehicles', drawerTask.rentalVehicles.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
                          <Stack direction="row" spacing={1} alignItems="center">
                            <TextField size="small" sx={{ flex: 1 }} label="Plate no." value={r.plate || ''} onChange={e => setDrawerField('rentalVehicles', drawerTask.rentalVehicles.map((x, j) => (j === i ? { ...x, plate: e.target.value } : x)))} />
                            <TextField size="small" sx={{ flex: 1 }} label="Rented from" value={r.supplier || ''} onChange={e => setDrawerField('rentalVehicles', drawerTask.rentalVehicles.map((x, j) => (j === i ? { ...x, supplier: e.target.value } : x)))} />
                            <Button size="small" color="error" onClick={() => setDrawerField('rentalVehicles', drawerTask.rentalVehicles.filter((_, j) => j !== i))}>Remove</Button>
                          </Stack>
                        </Box>
                      ))}
                    </Box>
                    <Box>
                      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={0.75}>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          Rental labour (not ERP users)
                        </Typography>
                        <Button size="small" onClick={() => setDrawerField('rentalLabours', [...(drawerTask.rentalLabours || []), { name: '', phone: '', company: '' }])}>Add rental labour</Button>
                      </Stack>
                      {(drawerTask.rentalLabours || []).map((r, i) => (
                        <Box key={i} sx={{ p: 1.25, mb: 1, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                          <TextField size="small" fullWidth sx={{ mb: 1 }} label="Name" value={r.name || ''} onChange={e => setDrawerField('rentalLabours', drawerTask.rentalLabours.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                          <Stack direction="row" spacing={1} alignItems="center">
                            <TextField size="small" sx={{ flex: 1 }} label="Phone" value={r.phone || ''} onChange={e => setDrawerField('rentalLabours', drawerTask.rentalLabours.map((x, j) => (j === i ? { ...x, phone: sanitizePhoneInput(e.target.value) } : x)))} />
                            <TextField size="small" sx={{ flex: 1 }} label="Supplied by" value={r.company || ''} onChange={e => setDrawerField('rentalLabours', drawerTask.rentalLabours.map((x, j) => (j === i ? { ...x, company: e.target.value } : x)))} />
                            <Button size="small" color="error" onClick={() => setDrawerField('rentalLabours', drawerTask.rentalLabours.filter((_, j) => j !== i))}>Remove</Button>
                          </Stack>
                        </Box>
                      ))}
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary" fontWeight={600} display="block" mb={0.75}>
                        Task status
                      </Typography>
                      <TaskStatusSegments
                        value={drawerTask.status}
                        onChange={v => setDrawerField('status', v)}
                      />
                    </Box>
                  </Stack>
                </Box>

                <Divider />

                {/* Notes */}
                <Box>
                  <Typography variant="overline" color="text.secondary" fontSize="0.65rem" letterSpacing={1} display="block" mb={1.5}>
                    Notes
                  </Typography>
                  <TextField
                    fullWidth
                    multiline
                    rows={3}
                    label="Task notes"
                    value={drawerTask.notes}
                    onChange={e => setDrawerField('notes', e.target.value)}
                    placeholder="Optional details for this task…"
                    sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  />
                </Box>

                <Divider />

                {/* Evidence */}
                <Box>
                  <Typography variant="overline" color="text.secondary" fontSize="0.65rem" letterSpacing={1} display="block" mb={1.5}>
                    Evidence
                  </Typography>
                  {drawerTask.id ? (
                    <Stack spacing={1.5}>
                      {filesError && <Alert severity="error" sx={{ borderRadius: 2 }} onClose={() => setFilesError('')}>{filesError}</Alert>}
                      {filesLoading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 1.5 }}>
                          <CircularProgress size={20} />
                        </Box>
                      ) : drawerFiles.length === 0 ? (
                        <Typography variant="body2" color="text.disabled">No evidence uploaded yet.</Typography>
                      ) : (
                        <Stack spacing={1}>
                          {drawerFiles.map(f => (
                            <Paper
                              key={f.id}
                              variant="outlined"
                              sx={{ p: 1, borderRadius: 2, display: 'flex', alignItems: 'center', gap: 1 }}
                            >
                              {isImageEvidence(f) ? (
                                <Box
                                  component="img"
                                  src={f.image_url}
                                  alt={f.original_name || 'evidence'}
                                  sx={{ width: 36, height: 36, borderRadius: 1, objectFit: 'cover', flexShrink: 0 }}
                                />
                              ) : (
                                <IconFile size={20} style={{ flexShrink: 0, opacity: 0.6 }} />
                              )}
                              <Typography
                                component="a"
                                href={f.image_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                variant="body2"
                                noWrap
                                sx={{ flex: 1, minWidth: 0, color: 'text.primary', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}
                              >
                                {f.original_name || 'File'}
                              </Typography>
                              <Tooltip title="Link to certificate">
                                <IconButton size="small" onClick={() => openLinkCertificateDialog(f)} sx={{ borderRadius: 1.5 }}>
                                  <IconCertificate size={16} />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Delete">
                                <IconButton size="small" color="error" onClick={() => handleDeleteEvidence(f.id)} sx={{ borderRadius: 1.5 }}>
                                  <IconTrash size={16} />
                                </IconButton>
                              </Tooltip>
                            </Paper>
                          ))}
                        </Stack>
                      )}
                      <Button
                        component="label"
                        size="small"
                        variant="outlined"
                        startIcon={uploadingFiles ? <CircularProgress size={14} /> : <IconUpload size={15} />}
                        disabled={uploadingFiles}
                        sx={{ borderRadius: 2, alignSelf: 'flex-start' }}
                      >
                        {uploadingFiles ? 'Uploading…' : 'Upload evidence'}
                        <input
                          type="file"
                          hidden
                          multiple
                          accept="*/*"
                          onChange={e => { if (e.target.files?.length) handleUploadEvidence(e.target.files); e.target.value = ''; }}
                        />
                      </Button>
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      Save this task first to attach evidence.
                    </Typography>
                  )}
                </Box>
              </Stack>
            </Box>

            {/* Drawer footer */}
            <Box sx={{ px: 3, py: 2.5, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', flexShrink: 0 }}>
              <Stack direction="row" spacing={1.5} justifyContent="flex-end">
                <Button variant="outlined" onClick={closeDrawer} sx={{ borderRadius: 2 }}>
                  Cancel
                </Button>
                <Button
                  variant="contained"
                  onClick={saveDrawerTask}
                  startIcon={<IconCheck size={16} />}
                  sx={{ borderRadius: 2, px: 3 }}
                >
                  {drawerTaskIdx === 'new' ? 'Add Task' : 'Save Task'}
                </Button>
              </Stack>
            </Box>
          </Box>
        )}
      </Drawer>

      <WorkTypesManageDialog
        open={manageTypesOpen}
        onClose={() => setManageTypesOpen(false)}
        onSaved={fetchWorkTypes}
      />

      {/* Collection details required dialog */}
      <Dialog
        open={collectionDialog}
        onClose={() => { setCollectionDialog(false); pendingDriverId.current = null; }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ pb: 1, fontWeight: 800 }}>
          Collection details required
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={2.5}>
            The driver needs to know where to go and who to contact. Fill in the collection details for the linked deal before assigning.
          </Typography>
          {collectionError && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{collectionError}</Alert>
          )}
          <Stack spacing={2}>
            <TextField
              fullWidth
              label="Google Maps link"
              placeholder="https://maps.google.com/..."
              value={collectionFields.pickup_location}
              onChange={e => setCollectionFields(f => ({ ...f, pickup_location: e.target.value }))}
              helperText="Paste the Maps URL for the pickup location"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <TextField
              fullWidth
              label="Contact name"
              placeholder="Name of the person at the site"
              value={collectionFields.pickup_contact_name}
              onChange={e => setCollectionFields(f => ({ ...f, pickup_contact_name: e.target.value }))}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <TextField
              fullWidth
              label="Contact number"
              type="tel"
              autoComplete="tel"
              placeholder={PHONE_PLACEHOLDER}
              value={collectionFields.pickup_contact_number}
              onChange={e => setCollectionFields(f => ({ ...f, pickup_contact_number: sanitizePhoneInput(e.target.value) }))}
              inputProps={{ inputMode: 'tel', maxLength: PHONE_MAX_DIGITS + 1 }}
              error={Boolean(collectionPhoneError)}
              helperText={collectionPhoneError || PHONE_HELP_TEXT}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button
            variant="outlined"
            onClick={() => { setCollectionDialog(false); pendingDriverId.current = null; }}
            sx={{ borderRadius: 2 }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={saveCollectionDetails}
            disabled={collectionSaving}
            startIcon={collectionSaving ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ borderRadius: 2, px: 3 }}
          >
            {collectionSaving ? 'Saving…' : 'Save & assign driver'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Link evidence to certificate request */}
      <Dialog
        open={Boolean(linkDialogFile)}
        onClose={closeLinkCertificateDialog}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ pb: 1, fontWeight: 800 }}>
          Link evidence to certificate
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Attach "{linkDialogFile?.original_name}" as a destruction photo on a certificate request for this deal.
          </Typography>
          {linkError && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{linkError}</Alert>}
          {certRequestsLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
              <CircularProgress size={24} />
            </Box>
          ) : certRequests.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No certificate request yet for this deal — create one from Certificate Management.
            </Typography>
          ) : (
            <Autocomplete
              options={certRequests}
              getOptionLabel={r => `#${r.id} — ${r.company_name || ''}`}
              value={certRequests.find(r => r.id === selectedCertRequestId) || null}
              onChange={(_, v) => setSelectedCertRequestId(v?.id || null)}
              renderInput={params => (
                <TextField {...params} label="Certificate request" sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
              )}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button variant="outlined" onClick={closeLinkCertificateDialog} sx={{ borderRadius: 2 }}>
            Cancel
          </Button>
          {certRequests.length > 0 && (
            <Button
              variant="contained"
              onClick={confirmLinkCertificate}
              disabled={!selectedCertRequestId || linkSaving}
              startIcon={linkSaving ? <CircularProgress size={16} color="inherit" /> : <IconCheck size={16} />}
              sx={{ borderRadius: 2, px: 3 }}
            >
              {linkSaving ? 'Linking…' : 'Link'}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </PageContainer>
  );
};

export default WorkOrderForm;
