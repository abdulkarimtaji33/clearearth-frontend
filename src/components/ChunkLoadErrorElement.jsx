import { useEffect, useRef, useState } from 'react';
import { useRouteError, useNavigate } from 'react-router';
import { Box, Button, CircularProgress, LinearProgress, Typography } from '@mui/material';
import { IconCloudUpload } from '@tabler/icons-react';
import { fetchServerBuild, isChunkLoadError, runningBuildId } from '../utils/chunkReload';

const POLL_MS = 4000;
const GIVE_UP_MS = 3 * 60 * 1000;

/**
 * Shown when a screen fails to load. If the cause is a deployment (the app was updated while this page was open, or
 * the server is restarting) it says so, waits for the new version and reloads by itself. Anything else is a real error.
 */
const ChunkLoadErrorElement = () => {
  const error = useRouteError();
  const navigate = useNavigate();
  // 'checking' | 'deploying' | 'error'
  const [state, setState] = useState('checking');
  const startedAt = useRef(Date.now());

  useEffect(() => {
    let cancelled = false;
    let timer;
    const stale = isChunkLoadError(error);

    const tick = async () => {
      const server = await fetchServerBuild();
      if (cancelled) return;
      const mine = runningBuildId();
      const changed = Boolean(server.ok && server.id && mine && server.id !== mine);
      if (server.ok && (changed || stale)) {
        // A newer build is live (or this chunk is gone): load it.
        setState('deploying');
        window.location.reload();
        return;
      }
      if (!server.ok) {
        // The server is not answering: a deployment is in progress. Keep waiting, then retry.
        setState('deploying');
        if (Date.now() - startedAt.current > GIVE_UP_MS) { setState('error'); return; }
        timer = setTimeout(tick, POLL_MS);
        return;
      }
      // Same build, server fine, not a missing file: a genuine error in this screen.
      setState('error');
    };
    tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [error]);

  if (state === 'checking') {
    return <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh"><CircularProgress /></Box>;
  }

  if (state === 'deploying') {
    return (
      <Box display="flex" flexDirection="column" alignItems="center" justifyContent="center" minHeight="60vh" gap={2} px={3}>
        <Box sx={{ width: 64, height: 64, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.light', color: 'primary.main' }}>
          <IconCloudUpload size={32} />
        </Box>
        <Typography variant="h5" fontWeight={800}>Deployment in progress</Typography>
        <Typography variant="body1" color="text.secondary" textAlign="center" maxWidth={460}>
          A new version of the system is being installed. This page will refresh by itself in a few moments. Nothing you saved is lost.
        </Typography>
        <Box sx={{ width: 260 }}><LinearProgress sx={{ borderRadius: 2 }} /></Box>
        <Button variant="outlined" onClick={() => window.location.reload()} sx={{ borderRadius: 2 }}>Refresh now</Button>
      </Box>
    );
  }

  console.error('Screen error:', error);
  const detail = String(error?.message || error || '').slice(0, 300);
  return (
    <Box display="flex" flexDirection="column" alignItems="center" justifyContent="center" minHeight="60vh" gap={2} px={3}>
      <Typography variant="h6" fontWeight={700}>Could not load this page</Typography>
      <Typography variant="body2" color="text.secondary" textAlign="center" maxWidth={460}>
        Something went wrong while showing this screen. Try again, or return to the dashboard.
      </Typography>
      {detail && (
        <Typography variant="caption" color="error" textAlign="center" maxWidth={560} sx={{ wordBreak: 'break-word' }}>
          {detail}
        </Typography>
      )}
      <Box display="flex" gap={1.5} flexWrap="wrap" justifyContent="center">
        <Button variant="contained" onClick={() => window.location.reload()} sx={{ borderRadius: 2 }}>Refresh</Button>
        <Button variant="outlined" onClick={() => navigate('/erp/dashboard')} sx={{ borderRadius: 2 }}>Go to dashboard</Button>
      </Box>
    </Box>
  );
};

export default ChunkLoadErrorElement;
