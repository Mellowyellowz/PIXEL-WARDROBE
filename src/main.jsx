import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(e) { return { error: e?.message || "Unknown error" }; }
  render() {
    if (this.state.error) return (
      <div style={{fontFamily:"monospace",padding:24,background:"#000",color:"#fff",minHeight:"100vh"}}>
        <div style={{fontSize:12,marginBottom:16}}>■ PIXEL WARDROBE — ERROR</div>
        <div style={{fontSize:10,color:"#f66",marginBottom:16}}>{this.state.error}</div>
        <button onClick={()=>{ localStorage.clear(); window.location.reload(); }}
          style={{fontFamily:"monospace",background:"#fff",color:"#000",border:"none",padding:"10px 16px",cursor:"pointer",fontSize:10}}>
          RESET &amp; RELOAD
        </button>
      </div>
    );
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
