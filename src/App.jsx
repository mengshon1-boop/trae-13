import { useState, useEffect, useRef } from 'react'
import './App.css'

const FOCUS_MINUTES = 25
const BREAK_MINUTES = 5

const defaultTasks = [
  {
    id: 1,
    title: '完成项目文档',
    estimatedPomodoros: 3,
    completedPomodoros: 2,
    priority: 'high',
    notes: '包含API文档和用户手册',
    completed: false
  },
  {
    id: 2,
    title: '代码审查',
    estimatedPomodoros: 2,
    completedPomodoros: 1,
    priority: 'medium',
    notes: '审查新功能的Pull Request',
    completed: false
  },
  {
    id: 3,
    title: '学习React高级概念',
    estimatedPomodoros: 4,
    completedPomodoros: 0,
    priority: 'low',
    notes: 'Hooks、Context、性能优化等',
    completed: false
  }
]

const getTodayDate = () => {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

function App() {
  const [tasks, setTasks] = useState(() => {
    const saved = localStorage.getItem('pomodoro_tasks')
    return saved ? JSON.parse(saved) : defaultTasks
  })
  
  const [currentTaskId, setCurrentTaskId] = useState(() => {
    const saved = localStorage.getItem('pomodoro_current_task')
    return saved ? parseInt(saved) : null
  })
  
  const [timerMode, setTimerMode] = useState('focus')
  const [timeLeft, setTimeLeft] = useState(FOCUS_MINUTES * 60)
  const [isRunning, setIsRunning] = useState(false)
  
  const [dailyStats, setDailyStats] = useState(() => {
    const saved = localStorage.getItem('pomodoro_daily_stats')
    if (saved) {
      const parsed = JSON.parse(saved)
      if (parsed.date === getTodayDate()) {
        return parsed
      }
    }
    return {
      date: getTodayDate(),
      completedPomodoros: 0,
      completedTasks: 0,
      totalFocusMinutes: 0
    }
  })
  
  const [editingTaskId, setEditingTaskId] = useState(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    estimatedPomodoros: 1,
    priority: 'medium',
    notes: ''
  })
  
  const intervalRef = useRef(null)
  const focusStartTimeRef = useRef(null)

  useEffect(() => {
    localStorage.setItem('pomodoro_tasks', JSON.stringify(tasks))
  }, [tasks])

  useEffect(() => {
    if (currentTaskId !== null) {
      localStorage.setItem('pomodoro_current_task', currentTaskId.toString())
    } else {
      localStorage.removeItem('pomodoro_current_task')
    }
  }, [currentTaskId])

  useEffect(() => {
    localStorage.setItem('pomodoro_daily_stats', JSON.stringify(dailyStats))
  }, [dailyStats])

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            handleTimerComplete()
            return 0
          }
          return prev - 1
        })
      }, 1000)
      
      if (timerMode === 'focus') {
        focusStartTimeRef.current = Date.now()
      }
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
      
      if (timerMode === 'focus' && focusStartTimeRef.current) {
        const elapsedMs = Date.now() - focusStartTimeRef.current
        const elapsedMinutes = Math.floor(elapsedMs / 60000)
        if (elapsedMinutes > 0) {
          setDailyStats(prev => ({
            ...prev,
            totalFocusMinutes: prev.totalFocusMinutes + elapsedMinutes
          }))
        }
        focusStartTimeRef.current = null
      }
    }
    
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [isRunning, timerMode])

  const handleTimerComplete = () => {
    setIsRunning(false)
    clearInterval(intervalRef.current)
    
    if (timerMode === 'focus') {
      if (currentTaskId !== null) {
        setTasks(prev => prev.map(task => {
          if (task.id === currentTaskId) {
            const newCompleted = task.completedPomodoros + 1
            const isNowCompleted = !task.completed && newCompleted >= task.estimatedPomodoros
            return {
              ...task,
              completedPomodoros: newCompleted,
              completed: isNowCompleted
            }
          }
          return task
        }))
        
        setDailyStats(prev => {
          const currentTask = tasks.find(t => t.id === currentTaskId)
          const newCompletedPomodoros = prev.completedPomodoros + 1
          const newCompletedTasks = currentTask && 
            !currentTask.completed && 
            currentTask.completedPomodoros + 1 >= currentTask.estimatedPomodoros
            ? prev.completedTasks + 1
            : prev.completedTasks
          
          return {
            ...prev,
            completedPomodoros: newCompletedPomodoros,
            completedTasks: newCompletedTasks,
            totalFocusMinutes: prev.totalFocusMinutes + FOCUS_MINUTES
          }
        })
      } else {
        setDailyStats(prev => ({
          ...prev,
          completedPomodoros: prev.completedPomodoros + 1,
          totalFocusMinutes: prev.totalFocusMinutes + FOCUS_MINUTES
        }))
      }
    }
  }

  const startTimer = () => {
    setIsRunning(true)
  }

  const pauseTimer = () => {
    setIsRunning(false)
  }

  const resetTimer = () => {
    setIsRunning(false)
    clearInterval(intervalRef.current)
    setTimeLeft(timerMode === 'focus' ? FOCUS_MINUTES * 60 : BREAK_MINUTES * 60)
    focusStartTimeRef.current = null
  }

  const switchMode = (mode) => {
    setIsRunning(false)
    clearInterval(intervalRef.current)
    setTimerMode(mode)
    setTimeLeft(mode === 'focus' ? FOCUS_MINUTES * 60 : BREAK_MINUTES * 60)
    focusStartTimeRef.current = null
  }

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  const handleAddTask = () => {
    if (!formData.title.trim()) return
    
    const newTask = {
      id: Date.now(),
      title: formData.title,
      estimatedPomodoros: parseInt(formData.estimatedPomodoros) || 1,
      completedPomodoros: 0,
      priority: formData.priority,
      notes: formData.notes,
      completed: false
    }
    
    setTasks(prev => [...prev, newTask])
    setFormData({
      title: '',
      estimatedPomodoros: 1,
      priority: 'medium',
      notes: ''
    })
    setShowAddForm(false)
  }

  const handleEditTask = (task) => {
    setEditingTaskId(task.id)
    setFormData({
      title: task.title,
      estimatedPomodoros: task.estimatedPomodoros,
      priority: task.priority,
      notes: task.notes
    })
  }

  const handleSaveEdit = () => {
    if (!formData.title.trim()) return
    
    setTasks(prev => prev.map(task => {
      if (task.id === editingTaskId) {
        const isNowCompleted = task.completedPomodoros >= parseInt(formData.estimatedPomodoros)
        return {
          ...task,
          title: formData.title,
          estimatedPomodoros: parseInt(formData.estimatedPomodoros) || 1,
          priority: formData.priority,
          notes: formData.notes,
          completed: isNowCompleted
        }
      }
      return task
    }))
    
    setEditingTaskId(null)
    setFormData({
      title: '',
      estimatedPomodoros: 1,
      priority: 'medium',
      notes: ''
    })
  }

  const handleDeleteTask = (taskId) => {
    if (currentTaskId === taskId) {
      setCurrentTaskId(null)
    }
    setTasks(prev => prev.filter(task => task.id !== taskId))
  }

  const handleSelectTask = (taskId) => {
    if (currentTaskId === taskId) {
      setCurrentTaskId(null)
    } else {
      setCurrentTaskId(taskId)
    }
  }

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high': return '#e53935'
      case 'medium': return '#ffb300'
      case 'low': return '#43a047'
      default: return '#757575'
    }
  }

  const currentTask = tasks.find(t => t.id === currentTaskId)

  return (
    <div className="app">
      <header className="header">
        <h1>🍅 番茄钟任务看板</h1>
      </header>
      
      <main className="main-content">
        <div className="task-panel">
          <div className="panel-header">
            <h2>任务列表</h2>
            <button 
              className="btn btn-primary"
              onClick={() => setShowAddForm(true)}
            >
              + 新增任务
            </button>
          </div>
          
          {showAddForm && (
            <div className="task-form">
              <h3>新增任务</h3>
              <div className="form-group">
                <label>任务标题</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  placeholder="输入任务标题..."
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>预计番茄数</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.estimatedPomodoros}
                    onChange={(e) => setFormData({...formData, estimatedPomodoros: e.target.value})}
                  />
                </div>
                <div className="form-group">
                  <label>优先级</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({...formData, priority: e.target.value})}
                  >
                    <option value="high">高</option>
                    <option value="medium">中</option>
                    <option value="low">低</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>备注</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  placeholder="添加备注..."
                  rows="2"
                />
              </div>
              <div className="form-actions">
                <button 
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowAddForm(false)
                    setFormData({
                      title: '',
                      estimatedPomodoros: 1,
                      priority: 'medium',
                      notes: ''
                    })
                  }}
                >
                  取消
                </button>
                <button 
                  className="btn btn-primary"
                  onClick={handleAddTask}
                >
                  保存
                </button>
              </div>
            </div>
          )}
          
          <div className="task-list">
            {tasks.length === 0 ? (
              <div className="empty-state">
                <p>暂无任务，点击"新增任务"开始添加</p>
              </div>
            ) : (
              tasks.map(task => (
                <div 
                  key={task.id}
                  className={`task-card ${currentTaskId === task.id ? 'selected' : ''} ${task.completed ? 'completed' : ''}`}
                  onClick={() => handleSelectTask(task.id)}
                >
                  {editingTaskId === task.id ? (
                    <div className="edit-form" onClick={(e) => e.stopPropagation()}>
                      <div className="form-group">
                        <input
                          type="text"
                          value={formData.title}
                          onChange={(e) => setFormData({...formData, title: e.target.value})}
                        />
                      </div>
                      <div className="form-row">
                        <div className="form-group">
                          <label>番茄数</label>
                          <input
                            type="number"
                            min="1"
                            value={formData.estimatedPomodoros}
                            onChange={(e) => setFormData({...formData, estimatedPomodoros: e.target.value})}
                          />
                        </div>
                        <div className="form-group">
                          <label>优先级</label>
                          <select
                            value={formData.priority}
                            onChange={(e) => setFormData({...formData, priority: e.target.value})}
                          >
                            <option value="high">高</option>
                            <option value="medium">中</option>
                            <option value="low">低</option>
                          </select>
                        </div>
                      </div>
                      <div className="form-group">
                        <textarea
                          value={formData.notes}
                          onChange={(e) => setFormData({...formData, notes: e.target.value})}
                          rows="2"
                        />
                      </div>
                      <div className="form-actions">
                        <button 
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingTaskId(null)
                            setFormData({
                              title: '',
                              estimatedPomodoros: 1,
                              priority: 'medium',
                              notes: ''
                            })
                          }}
                        >
                          取消
                        </button>
                        <button 
                          className="btn btn-primary btn-sm"
                          onClick={handleSaveEdit}
                        >
                          保存
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="task-header">
                        <h3 className={task.completed ? 'strikethrough' : ''}>{task.title}</h3>
                        <span 
                          className="priority-badge"
                          style={{ backgroundColor: getPriorityColor(task.priority) }}
                        >
                          {task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}
                        </span>
                      </div>
                      <div className="task-progress">
                        <div className="progress-bar">
                          <div 
                            className="progress-fill"
                            style={{ width: `${Math.min(100, (task.completedPomodoros / task.estimatedPomodoros) * 100)}%` }}
                          />
                        </div>
                        <span className="pomodoro-count">
                          🍅 {task.completedPomodoros} / {task.estimatedPomodoros}
                        </span>
                      </div>
                      {task.notes && (
                        <p className="task-notes">{task.notes}</p>
                      )}
                      <div className="task-actions" onClick={(e) => e.stopPropagation()}>
                        <button 
                          className="btn-icon"
                          onClick={() => handleEditTask(task)}
                          title="编辑"
                        >
                          ✏️
                        </button>
                        <button 
                          className="btn-icon"
                          onClick={() => handleDeleteTask(task.id)}
                          title="删除"
                        >
                          🗑️
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
        
        <div className="timer-panel">
          <div className="timer-container">
            <div className="timer-mode-switch">
              <button 
                className={`mode-btn ${timerMode === 'focus' ? 'active' : ''}`}
                onClick={() => switchMode('focus')}
              >
                专注模式
              </button>
              <button 
                className={`mode-btn ${timerMode === 'break' ? 'active' : ''}`}
                onClick={() => switchMode('break')}
              >
                休息模式
              </button>
            </div>
            
            <div className={`timer-display ${timerMode}`}>
              <span className="time">{formatTime(timeLeft)}</span>
              <span className="mode-label">
                {timerMode === 'focus' ? `${FOCUS_MINUTES}分钟专注` : `${BREAK_MINUTES}分钟休息`}
              </span>
            </div>
            
            {currentTask && (
              <div className="current-task">
                <span className="label">当前任务：</span>
                <span className="task-title">{currentTask.title}</span>
              </div>
            )}
            
            <div className="timer-controls">
              {!isRunning ? (
                <button 
                  className="btn btn-large btn-primary"
                  onClick={startTimer}
                >
                  ▶ 开始
                </button>
              ) : (
                <button 
                  className="btn btn-large btn-warning"
                  onClick={pauseTimer}
                >
                  ⏸ 暂停
                </button>
              )}
              <button 
                className="btn btn-large btn-secondary"
                onClick={resetTimer}
              >
                🔄 重置
              </button>
            </div>
            
            <div className="timer-tip">
              <p>💡 提示：完成一个番茄钟后，当前任务的已完成番茄数会自动 +1</p>
            </div>
          </div>
        </div>
      </main>
      
      <footer className="stats-footer">
        <div className="stats-container">
          <h3>📊 今日统计</h3>
          <div className="stats-items">
            <div className="stat-item">
              <span className="stat-value">{dailyStats.completedPomodoros}</span>
              <span className="stat-label">完成番茄数</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">{dailyStats.completedTasks}</span>
              <span className="stat-label">完成任务数</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">{dailyStats.totalFocusMinutes}</span>
              <span className="stat-label">总专注分钟</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
