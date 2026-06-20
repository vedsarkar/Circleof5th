import CircleOfFifths from './CircleOfFifths';

export default function App() {
  return (
    <main
      style={{
        minHeight: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '44px 18px 60px',
        gap: 6,
      }}
    >
      <header style={{ textAlign: 'center', marginBottom: 18, maxWidth: 620 }}>
        <h1
          style={{
            margin: 0,
            fontSize: 34,
            lineHeight: 1.1,
            fontWeight: 800,
            letterSpacing: '-0.01em',
            background: 'linear-gradient(95deg, #2d3a44, #4a6b7a)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          }}
        >
          Circle of Fifths
        </h1>
        <p style={{ margin: '10px 0 0', fontSize: 15, color: '#6b7682' }}>
          An interactive harmonic explorer. Click any chord and the wheel spins it to the top while the fixed
          colored container re-maps every scale degree around it.
        </p>
      </header>

      <CircleOfFifths />
    </main>
  );
}
