import {createRoot} from 'react-dom/client';
import App from './App.tsx'; import {LicenseBoundary} from './components/LicenseBoundary';
import './index.css';
import './light-theme.css';

createRoot(document.getElementById('root')!).render(<LicenseBoundary><App /></LicenseBoundary>);
