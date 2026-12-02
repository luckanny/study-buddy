import { useState, useEffect } from 'react';
import { useSpeak } from '../speech/useSpeak';

interface PinGateProps {
  onAuth: () => void;
}

type PinMode = 'set' | 'confirm' | 'verify';

export function PinGate({ onAuth }: PinGateProps) {
  const [mode, setMode] = useState<PinMode>('set');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [error, setError] = useState('');
  const { speak } = useSpeak();

  useEffect(() => {
    const storedPin = localStorage.getItem('pin');
    if (storedPin) {
      setMode('verify');
    } else {
      setMode('set');
    }
  }, []);

  const handleDigit = (digit: string) => {
    setError('');
    const newPin = pin + digit;
    setPin(newPin);

    if (newPin.length === 6) {
      if (mode === 'set') {
        setFirstPin(newPin);
        setMode('confirm');
        setPin('');
      } else if (mode === 'confirm') {
        if (newPin === firstPin) {
          localStorage.setItem('pin', newPin);
          speak('设置成功');
          onAuth();
        } else {
          setError('两次密码不一致，请重新设置');
          setMode('set');
          setPin('');
          setFirstPin('');
        }
      } else if (mode === 'verify') {
        const storedPin = localStorage.getItem('pin');
        if (newPin === storedPin) {
          speak('验证成功');
          onAuth();
        } else {
          setError('密码错误');
          setPin('');
        }
      }
    }
  };

  const handleBackspace = () => {
    setError('');
    setPin(pin.slice(0, -1));
  };

  const getTitle = () => {
    if (mode === 'set') return '设置密码';
    if (mode === 'confirm') return '确认密码';
    return '输入密码';
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '400px', margin: '0 auto' }}>
      <h1 style={{ textAlign: 'center', marginBottom: '2rem' }}>{getTitle()}</h1>
      
      {error && (
        <div style={{ 
          padding: '1rem', 
          backgroundColor: '#ffebee', 
          color: '#c62828',
          borderRadius: '0.5rem',
          marginBottom: '1rem',
          textAlign: 'center'
        }}>
          {error}
        </div>
      )}

      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        marginBottom: '2rem',
        fontSize: '2rem',
        letterSpacing: '0.5rem'
      }}>
        {[0, 1, 2, 3, 4, 5].map(i => (
          <div
            key={i}
            style={{
              width: '2rem',
              height: '2rem',
              border: '2px solid #ccc',
              borderRadius: '0.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 0.25rem',
              backgroundColor: i < pin.length ? '#2196F3' : 'white'
            }}
          />
        ))}
      </div>

      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(3, 1fr)', 
        gap: '1rem',
        maxWidth: '300px',
        margin: '0 auto'
      }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(digit => (
          <button
            key={digit}
            onClick={() => {
              speak(digit.toString());
              handleDigit(digit.toString());
            }}
            aria-label={digit.toString()}
            style={{
              padding: '1.5rem',
              fontSize: '1.5rem',
              backgroundColor: '#f5f5f5',
              border: '1px solid #ddd',
              borderRadius: '0.5rem',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            {digit}
          </button>
        ))}
        <button
          onClick={() => {
            speak('删除');
            handleBackspace();
          }}
          aria-label="删除"
          style={{
            padding: '1.5rem',
            fontSize: '1rem',
            backgroundColor: '#ffebee',
            border: '1px solid #ef5350',
            borderRadius: '0.5rem',
            cursor: 'pointer',
            color: '#c62828'
          }}
        >
          删除
        </button>
      </div>
    </div>
  );
}
