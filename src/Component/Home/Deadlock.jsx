import { Upload, FileText, Clock, Shuffle, AlertTriangle, CheckCircle, Play } from 'lucide-react';
import { useState, useEffect } from 'react';

const DeadlockSimulator = () => {
  const [activeTab, setActiveTab] = useState('detection');
  const [uploadedFile, setUploadedFile] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Load previous file and mode from localStorage
  useEffect(() => {
    const savedFile = localStorage.getItem('uploadedFile');
    const savedMode = localStorage.getItem('lastMode');
    if (savedFile && savedMode) {
      const parsedFile = JSON.parse(savedFile);
      setUploadedFile(parsedFile);
      processFile(parsedFile.content, savedMode);
      setActiveTab(savedMode);
    }
  }, []);

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (file && file.type === 'text/plain') {
      const reader = new FileReader();
      reader.onload = (e) => {
        const fileData = {
          name: file.name,
          content: e.target.result
        };
        setUploadedFile(fileData);
        setResults(null);
        setError('');
        localStorage.setItem('uploadedFile', JSON.stringify(fileData));
      };
      reader.readAsText(file);
    } else {
      setError('Please upload a valid .txt file');
    }
  };

  const handleAnalyze = () => {
    if (uploadedFile) {
      localStorage.setItem('lastMode', activeTab);
      processFile(uploadedFile.content, activeTab);
    }
  };

  const processFile = async (fileContent, mode) => {
    setLoading(true);
    setError('');
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const lines = fileContent.trim().split('\n').filter(line => line.trim());
      const processes = lines.map(line => {
        const parts = line.trim().split(/\s+/);
        return {
          id: parseInt(parts[0]),
          locked: parseInt(parts[1]),
          waiting: parseInt(parts[2])
        };
      });
      if (processes.length === 0) throw new Error('No valid process data found in file');
      const result = calculateResults(processes, mode);
      setResults(result);
    } catch (err) {
      setError(err.message || 'Error processing file');
    } finally {
      setLoading(false);
    }
  };

  const calculateResults = (processes, mode) => {
    const processCount = processes.length;
    const allFiles = new Set();
    processes.forEach(p => {
      allFiles.add(p.locked);
      allFiles.add(p.waiting);
    });
    const fileCount = allFiles.size;
    let deadlock = false;
    let deadlockedProcesses = [];

    for (let i = 0; i < processes.length; i++) {
      for (let j = i + 1; j < processes.length; j++) {
        const p1 = processes[i];
        const p2 = processes[j];
        if ((p1.locked === p2.waiting && p2.locked === p1.waiting) ||
            (p1.waiting === p2.locked && p2.waiting === p1.locked)) {
          deadlock = true;
          deadlockedProcesses.push(p1.id, p2.id);
        }
      }
    }

    deadlockedProcesses = [...new Set(deadlockedProcesses)];
    const result = {
      processes: processCount,
      files: fileCount,
      processData: processes,
      deadlock,
      deadlockedProcesses
    };

    if (mode === 'detection') {
      if (deadlock) result.terminateProcess = Math.min(...deadlockedProcesses);
    } else if (mode === 'execution') {
      if (!deadlock) {
        const fileRequests = {};
        processes.forEach(p => {
          if (p.waiting !== 0) {
            fileRequests[p.waiting] = (fileRequests[p.waiting] || 0) + 1;
          }
        });
        const maxRequests = Math.max(...Object.values(fileRequests), 0);
        result.minExecutionTime = maxRequests + 1;
      }
    } else if (mode === 'reallocation') {
      if (deadlock) {
        const timeline = [];
        let time = 0;
        const sortedProcesses = [...processes].sort((a, b) => a.id - b.id);
        sortedProcesses.forEach((process, index) => {
          timeline.push({
            time,
            processId: process.id,
            files: [process.locked, process.waiting]
          });
          if ((index + 1) % 2 === 0) time++;
        });
        result.reallocation = timeline;
        result.simulationTime = time + 1;
      }
    }
    return result;
  };

  const renderProcessTable = (processes, deadlockedProcesses = []) => (
    <div className="overflow-x-auto">
      <table className="min-w-full bg-white border border-gray-200 rounded-lg">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Process ID</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Locked File</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Waiting File</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
          </tr>
        </thead>
        <tbody>
          {processes.map((process, index) => {
            const isDeadlocked = deadlockedProcesses.includes(process.id);
            return (
              <tr key={index} className={`${index % 2 === 0 ? 'bg-gray-50' : 'bg-white'} ${isDeadlocked ? 'bg-red-50 border-l-4 border-red-400' : ''}`}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{process.id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{process.locked}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{process.waiting}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {isDeadlocked ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                      <AlertTriangle className="w-3 h-3 mr-1" />
                      Deadlocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Safe
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderReallocationTimeline = (timeline) => (
    <div className="mt-6">
      <h3 className="text-lg font-semibold mb-4">Reallocation Timeline</h3>
      <div className="space-y-2">
        {timeline.map((entry, index) => (
          <div key={index} className="flex items-center p-3 bg-blue-50 border-l-4 border-blue-400 rounded">
            <div className="flex-shrink-0 w-16 text-sm font-medium text-gray-600">
              T={entry.time}
            </div>
            <div className="ml-4">
              <span className="font-medium">Process {entry.processId}</span> gets files: {entry.files.join(', ')}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderResults = () => {
    if (!results) return null;
    return (
      <div className="mt-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-blue-50 p-4 rounded-lg">
            <h3 className="text-lg font-semibold text-blue-900">Processes</h3>
            <p className="text-2xl font-bold text-blue-700">{results.processes}</p>
          </div>
          <div className="bg-green-50 p-4 rounded-lg">
            <h3 className="text-lg font-semibold text-green-900">Files</h3>
            <p className="text-2xl font-bold text-green-700">{results.files}</p>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-4">Process Details</h3>
          {renderProcessTable(results.processData, results.deadlockedProcesses)}
        </div>

        <div className="bg-white p-6 border rounded-lg shadow-sm">
          {activeTab === 'detection' && (
            <div>
              <h3 className="text-lg font-semibold mb-4">Deadlock Analysis</h3>
              {results.deadlock ? (
                <div className="space-y-4">
                  <div className="flex items-center text-red-600">
                    <AlertTriangle className="w-5 h-5 mr-2" />
                    <span className="font-medium">Deadlock Detected!</span>
                  </div>
                  {results.terminateProcess && (
                    <div className="bg-yellow-50 p-4 rounded border-l-4 border-yellow-400">
                      <p><strong>Recommended Termination:</strong> Process {results.terminateProcess}</p>
                      <p className="text-sm text-gray-600 mt-1">Terminating this process will break the deadlock cycle.</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center text-green-600">
                  <CheckCircle className="w-5 h-5 mr-2" />
                  <span className="font-medium">No Deadlock Detected</span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'execution' && (
            <div>
              <h3 className="text-lg font-semibold mb-4">Execution Time Analysis</h3>
              {results.deadlock ? (
                <div className="text-red-600">
                  <AlertTriangle className="w-5 h-5 inline mr-2" />
                  Deadlock detected. No minimum time execution possible.
                </div>
              ) : (
                <div className="bg-green-50 p-4 rounded border-l-4 border-green-400">
                  <p className="font-medium">Minimum Execution Time: <span className="text-2xl text-green-700">{results.minExecutionTime}</span> time units</p>
                  <p className="text-sm text-gray-600 mt-1">Based on maximum concurrent file requests and parallel execution.</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'reallocation' && (
            <div>
              <h3 className="text-lg font-semibold mb-4">Process Reallocation</h3>
              {results.deadlock ? (
                <div>
                  <div className="mb-4 text-blue-600">
                    <Shuffle className="w-5 h-5 inline mr-2" />
                    Reallocation performed to avoid deadlock
                  </div>
                  {results.reallocation && renderReallocationTimeline(results.reallocation)}
                  {results.simulationTime && (
                    <div className="mt-4 bg-blue-50 p-4 rounded border-l-4 border-blue-400">
                      <p className="font-medium">Total Simulation Time: <span className="text-2xl text-blue-700">{results.simulationTime}</span> time units</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-green-600">
                  <CheckCircle className="w-5 h-5 inline mr-2" />
                  No reallocation needed - system is deadlock-free
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <h1 className="text-3xl font-bold text-gray-900">Deadlock Detection Simulator</h1>
            <p className="mt-2 text-gray-600">Operating Systems Multi-Process Environment Analysis</p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">Upload Process File</h2>
          <div className="flex items-center space-x-4">
            <label className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md cursor-pointer hover:bg-blue-700">
              <Upload className="w-4 h-4 mr-2" />
              Choose File
              <input type="file" accept=".txt" onChange={handleFileUpload} className="hidden" />
            </label>
            {uploadedFile && (
              <span className="flex items-center text-green-600">
                <FileText className="w-4 h-4 mr-1" />
                {uploadedFile.name}
              </span>
            )}
            {uploadedFile && (
              <button
                onClick={() => {
                  localStorage.removeItem('uploadedFile');
                  localStorage.removeItem('lastMode');
                  setUploadedFile(null);
                  setResults(null);
                  setError('');
                }}
                className="text-sm text-red-600 hover:underline"
              >
                Clear Saved File
              </button>
            )}
          </div>
          {error && <div className="mt-3 text-red-600 text-sm">{error}</div>}
        </div>

        <div className="bg-white rounded-lg shadow-sm mb-8">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8" aria-label="Tabs">
              {['detection', 'execution', 'reallocation'].map(tab => {
                const labels = {
                  detection: 'Deadlock Detection',
                  execution: 'Execution Time',
                  reallocation: 'Reallocation'
                };
                const icons = {
                  detection: <AlertTriangle className="w-4 h-4 inline mr-2" />,
                  execution: <Clock className="w-4 h-4 inline mr-2" />,
                  reallocation: <Shuffle className="w-4 h-4 inline mr-2" />
                };
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`py-4 px-6 border-b-2 font-medium text-sm ${
                      activeTab === tab
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    {icons[tab]} {labels[tab]}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-6">
            <div className="mb-6">
              {activeTab === 'detection' && (
                <>
                  <h3 className="text-lg font-semibold mb-2">Task 1, 3, 4: Deadlock Detection & Process Termination</h3>
                  <p className="text-gray-600">Analyzes the system for deadlocks and suggests which process to terminate.</p>
                </>
              )}
              {activeTab === 'execution' && (
                <>
                  <h3 className="text-lg font-semibold mb-2">Task 2: Minimum Execution Time Calculation</h3>
                  <p className="text-gray-600">Computes the minimum time required for all processes to complete.</p>
                </>
              )}
              {activeTab === 'reallocation' && (
                <>
                  <h3 className="text-lg font-semibold mb-2">Task 5: Deadlock-Free Reallocation</h3>
                  <p className="text-gray-600">Provides a strategy to reallocate resources and prevent deadlocks.</p>
                </>
              )}
            </div>
            <button
              onClick={handleAnalyze}
              disabled={!uploadedFile || loading}
              className={`inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md ${
                !uploadedFile || loading
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              {loading ? (
                <>
                  <div className="animate-spin -ml-1 mr-3 h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
                  Analyzing...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 mr-2" />
                  Analyze System
                </>
              )}
            </button>
          </div>
        </div>

        {renderResults()}
      </div>
    </div>
  );
};

export default DeadlockSimulator;
