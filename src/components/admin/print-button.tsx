'use client';

import { Printer } from 'lucide-react';

export const PrintButton = () => (
  <button type="button" className="btn btn-outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print or save as PDF</button>
);
