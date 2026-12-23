import { resolveGameMode } from './app/modeRouter';
import './styles/global.css';

const mode = resolveGameMode(window.location.search);
document.body.dataset.mode = mode.name;

if (mode.name === 'campaign') {
  void import('./app/campaignApp').then(({ startCampaign }) => startCampaign());
} else {
  void import('./app/sandboxApp').then(({ startSandbox }) => startSandbox());
}
