import React from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  return <h1>SnippetShelf</h1>;
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
