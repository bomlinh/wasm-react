import React, { useEffect, useState, useRef } from 'react';
import './App.css';

// 1. Define the interface for the WebAssembly Module including ccall and embind exports
interface WasmModule {
  // ccall: (
  //   ident: string,
  //   returnType: string | null,
  //   argTypes: string[],
  //   args: any[]
  // ) => any;
  // cwrap?: (
  //   ident: string,
  //   returnType: string | null,
  //   argTypes: string[]
  // ) => (...args: any[]) => any;
  sayHello?: () => void;
  sayHello2?: (name: string) => void;
}

// 2. Define the interface for the initialization function configuration
interface EmscriptenModuleConfig {
  canvas: HTMLCanvasElement | null;
  print: (...args: string[]) => void;
  printErr: (...args: string[]) => void;
  noInitialRun: boolean;
  onRuntimeInitialized: () => void;
}

// 3. Extend the default browser Window interface to prevent TypeScript errors
declare global {
  interface Window {
    createSample1?: (config: EmscriptenModuleConfig) => Promise<WasmModule>;
  }
}

const App: React.FC = () => {
  // Define data types for States
  const [status, setStatus] = useState<string>("모듈을 불러오는 중...");
  const [log, setLog] = useState<string>("");
  const [isReady, setIsReady] = useState<boolean>(false);
  const [inputName, setInputName] = useState<string>("Louis"); // State for sayHello2 parameter

  // Define data types for Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logRef = useRef<HTMLTextAreaElement>(null);
  const wasmModuleRef = useRef<WasmModule | null>(null);

  // Automatically scroll the log to the bottom when new logs are added
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [log]);

  const appendLog = (message: string) => {
    setLog((prev) => prev + message + "\n");
  };

  useEffect(() => {
    setStatus("sample_embind.js를 불러오는 중...");

    // Create a script element to dynamically load the sample1.js file from public/
    const script = document.createElement("script");
    script.src = "/sample_embind.js";
    script.async = true;

    script.onload = () => {
      // Safely check and call window.createSample1
      if (window.createSample1) {
        window.createSample1({
          canvas: canvasRef.current,
          print: (...args: string[]) => appendLog(args.join(" ")),
          printErr: (...args: string[]) => appendLog("[err] " + args.join(" ")),
          noInitialRun: true,
          onRuntimeInitialized() {
            appendLog("Runtime initialized.");
            setStatus("런타임 초기화 완료.");
          },
        })
          .then((mod: WasmModule) => {
            wasmModuleRef.current = mod;
            setIsReady(true);
            setStatus("모듈 준비 완료.");
            appendLog("Module promise resolved.");
          })
          .catch((err: Error) => {
            setStatus("모듈 로드 중 오류가 발생했습니다.");
            appendLog("Load failed: " + err.message);
            console.error(err);
          });
      }
    };

    document.body.appendChild(script);

    // Cleanup script element when the component unmounts
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const handleRun = () => {
    const wasmModule = wasmModuleRef.current;
    if (!wasmModule) {
      appendLog("모듈이 아직 준비되지 않았습니다.");
      return;
    }

    // appendLog(
    //   `Exports: sayHello=${typeof wasmModule.sayHello}, sayHello2=${typeof wasmModule.sayHello2}, ccall=${typeof wasmModule.ccall}, cwrap=${typeof wasmModule.cwrap}`
    // );

    // Call function 1: sayHello (No parameters)
    if (typeof wasmModule.sayHello === 'function') {
      appendLog('Calling sayHello()...');
      wasmModule.sayHello();
    }

    // Call function 2: sayHello2 (Embind export, not _sayHello2)
    try {
      if (typeof wasmModule.sayHello2 === 'function') {
        appendLog(`Calling sayHello2("${inputName}") via direct embind export...`);
        wasmModule.sayHello2(inputName);
        return;
      }

      // if (typeof wasmModule.cwrap === 'function') {
      //   appendLog(`sayHello2 is not exposed directly, using cwrap("sayHello2")...`);
      //   const sayHello2 = wasmModule.cwrap('sayHello2', null, ['string']);
      //   sayHello2(inputName);
      //   return;
      // }

      appendLog('Error: sayHello2 export was not found on the module.');
    } catch (e: any) {
      appendLog('Error calling sayHello2: ' + e.message);
    }
  };

  return (
    <div className="app">
      <h1>sample1m 테스트 (TypeScript - Updated)</h1>
      <p>
        이 페이지는 Emscripten MODULARIZE 출력인 <code>sample_embind.js</code>를
        불러와서 C++ export 함수 (sayHello, sayHello2)를 호출합니다.
      </p>

      <div className="status" id="status">
        {status}
      </div>
      <canvas id="canvas" tabIndex={-1} ref={canvasRef}></canvas>

      {/* Dynamic input box for sayHello2 parameter */}
      <div className="row" style={{ marginBottom: '14px', alignItems: 'center' }}>
        <span style={{ color: 'var(--muted)', fontSize: '14px' }}>Input Name:</span>
        <input 
          type="text" 
          value={inputName} 
          onChange={(e) => setInputName(e.target.value)}
          style={{
            background: 'var(--panel-2)',
            border: '1px solid var(--border)',
            color: 'var(--text)',
            padding: '8px 12px',
            borderRadius: '10px',
            outline: 'none',
            fontSize: '14px'
          }}
        />
      </div>

      <div className="row">
        <button id="btnRun" disabled={!isReady} onClick={handleRun}>
          WASM 실행
        </button>
        <button id="btnClear" className="secondary" onClick={() => setLog("")}>
          로그 지우기
        </button>
      </div>

      <textarea
        id="output"
        className="log"
        readOnly
        spellCheck={false}
        value={log}
        ref={logRef}
      />
    </div>
  );
};

export default App;
