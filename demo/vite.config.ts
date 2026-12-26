import {defineConfig} from 'vite';import react from '@vitejs/plugin-react';import tailwindcss from '@tailwindcss/vite';import path from 'node:path';
export default defineConfig({root:import.meta.dirname,plugins:[react(),tailwindcss()],build:{outDir:path.resolve(import.meta.dirname,'../dist-demo'),emptyOutDir:true},resolve:{dedupe:['react','react-dom']},server:{host:'127.0.0.1',strictPort:true},preview:{host:'127.0.0.1',strictPort:true}});

