import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import api from '../services/api';
import { Plus, X, Clock, Trash2, CalendarDays } from 'lucide-react';

const initialColumns = {
  'Todo': { id: 'Todo', title: 'To Do', taskIds: [] },
  'In Progress': { id: 'In Progress', title: 'In Progress', taskIds: [] },
  'Done': { id: 'Done', title: 'Done', taskIds: [] }
};

const KanbanBoard = () => {
  const [tasks, setTasks] = useState({});
  const [columns, setColumns] = useState(initialColumns);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState(''); // fixed missing state
  const [newTaskSubject, setNewTaskSubject] = useState('');
  const [newTaskChapters, setNewTaskChapters] = useState(0);
  const [newTaskDeadline, setNewTaskDeadline] = useState('');
  const [editingProgressId, setEditingProgressId] = useState(null);
  const [planTaskId, setPlanTaskId] = useState(null);

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    try {
      const res = await api.get('/tasks');
      const loadedTasks = {};
      const newCols = {
        'Todo': { ...initialColumns['Todo'], taskIds: [] },
        'In Progress': { ...initialColumns['In Progress'], taskIds: [] },
        'Done': { ...initialColumns['Done'], taskIds: [] }
      };

      res.data.forEach(task => {
        loadedTasks[task._id] = task;
        if(newCols[task.status]) {
          newCols[task.status].taskIds.push(task._id);
        } else {
          newCols['Todo'].taskIds.push(task._id);
        }
      });

      setTasks(loadedTasks);
      setColumns(newCols);
    } catch (err) {
      console.error(err);
    }
  };

  const generateTaskPlan = (task) => {
    if (!task) return null;
    const chapters = Number(task.chapters || 0);
    const dueDate = task.deadline ? new Date(task.deadline) : null;
    const today = new Date();
    const daysLeft = dueDate ? Math.max(1, Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24))) : null;
    const perDay = daysLeft ? (chapters > 0 ? Math.max(1, Math.ceil(chapters / daysLeft)) : 0) : 0;

    const schedule = [];
    if (chapters > 0 && daysLeft) {
      let remaining = chapters;
      let day = 1;
      while (remaining > 0 && day <= daysLeft) {
        const todayCount = Math.min(perDay, remaining);
        schedule.push(`Day ${day}: Study ${todayCount} chapter(s)`);
        remaining -= todayCount;
        day += 1;
      }
      if (remaining > 0) schedule.push(`Remaining ${remaining} chapter(s) after ${daysLeft} days`);
    }

    return { chapters, dueDate, daysLeft, perDay, schedule };
  };


  const onDragEnd = async (result) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const start = columns[source.droppableId];
    const finish = columns[destination.droppableId];

    if (start === finish) {
      const newTaskIds = Array.from(start.taskIds);
      newTaskIds.splice(source.index, 1);
      newTaskIds.splice(destination.index, 0, draggableId);
      const newCol = { ...start, taskIds: newTaskIds };
      setColumns({ ...columns, [newCol.id]: newCol });
      return;
    }

    const startTaskIds = Array.from(start.taskIds);
    startTaskIds.splice(source.index, 1);
    const newStart = { ...start, taskIds: startTaskIds };

    const finishTaskIds = Array.from(finish.taskIds);
    finishTaskIds.splice(destination.index, 0, draggableId);
    const newFinish = { ...finish, taskIds: finishTaskIds };

    setColumns({ ...columns, [newStart.id]: newStart, [newFinish.id]: newFinish });

    try {
      const dbTask = tasks[draggableId];
      let newProgress = dbTask.progress;
      if (finish.id === 'Done') newProgress = 100;
      else if (finish.id === 'Todo') newProgress = 0;

      const res = await api.put(`/tasks/${draggableId}`, { status: finish.id, progress: newProgress });
      setTasks({
         ...tasks,
         [draggableId]: { ...dbTask, status: finish.id, progress: res.data.progress }
      });
    } catch (err) {
      console.error('Failed to update task status:', err);
    }
  };

  const addTask = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/tasks', {
        title: newTaskTitle,
        description: newTaskDesc,
        subject: newTaskSubject,
        chapters: Number(newTaskChapters) || 0,
        deadline: newTaskDeadline || null,
        status: 'Todo'
      });
      const newT = res.data;
      setTasks({ ...tasks, [newT._id]: newT });
      
      const todoCol = columns['Todo'];
      setColumns({
        ...columns,
        'Todo': { ...todoCol, taskIds: [...todoCol.taskIds, newT._id]}
      });
      
      // reset modal state
      setIsModalOpen(false);
      setNewTaskTitle('');
      setNewTaskDesc('');
      setNewTaskSubject('');
      setNewTaskChapters(0);
      setNewTaskDeadline('');
    } catch(err) {
      console.error(err);
    }
  };

  const generateICS = () => {
    let icsContent = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//StudyPlanner AI//EN\n";
    Object.values(tasks).forEach(task => {
        if (task.deadline) {
            const dateStr = new Date(task.deadline).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
            icsContent += "BEGIN:VEVENT\n";
            icsContent += `UID:${task._id}\n`;
            icsContent += `DTSTAMP:${dateStr}\n`;
            icsContent += `DTSTART:${dateStr}\n`;
            icsContent += `SUMMARY:${task.title}\n`;
            icsContent += `DESCRIPTION:${task.description || ''}\\nSubject: ${task.subject || ''}\\nChapters: ${task.chapters || 0}\\nStatus: ${task.status}\n`;
            icsContent += "END:VEVENT\n";
        }
    });
    icsContent += "END:VCALENDAR";
    
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'study_tasks.ics');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const adjustTaskProgress = async (taskId, delta) => {
    const existing = tasks[taskId];
    if (!existing) return;
    const current = Number(existing.progress ?? 0);
    const next = Math.min(100, Math.max(0, current + delta));
    if (next === current) return;
    await updateTaskProgress(taskId, next);
  };

  const updateTaskProgress = async (taskId, newProgress) => {
    try {
      const val = parseInt(newProgress, 10);
      if (isNaN(val) || val < 0 || val > 100) return;
      const res = await api.put(`/tasks/${taskId}`, { progress: val });
      setTasks({
        ...tasks,
        [taskId]: { ...tasks[taskId], progress: res.data.progress }
      });
      setEditingProgressId(null);
    } catch(err) {
      console.error('Failed to update progress', err);
    }
  };

  const deleteTask = async (taskId) => {
    try {
      await api.delete(`/tasks/${taskId}`);
      const newTasks = { ...tasks };
      const taskToDelete = newTasks[taskId];
      delete newTasks[taskId];
      const colId = taskToDelete.status;
      const newCol = { ...columns[colId] };
      newCol.taskIds = newCol.taskIds.filter(id => id !== taskId);
      setTasks(newTasks);
      setColumns({ ...columns, [colId]: newCol });
    } catch(err) {
      console.error('Failed to delete task', err);
    }
  };

  const totalTasks = Object.keys(tasks).length;
  const totalProgress = Object.values(tasks).reduce((sum, task) => sum + Number(task.progress ?? 0), 0);
  const progressPercentage = totalTasks === 0 ? 0 : Math.round(totalProgress / totalTasks);

  return (
    <div className="kanban-wrapper" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Progress Bar & Calendar Sync */}
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
        <div style={{flex: 1, marginRight: '2rem'}}>
          <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)', alignItems: 'center'}}>
            <span>Overall Task Progress</span>
            <span>{progressPercentage}%</span>
          </div>
          <div style={{height: '8px', background: 'var(--glass-bg)', border: '1px solid var(--border-color)', borderRadius: '4px', overflow: 'hidden'}}>
            <div style={{height: '100%', width: `${progressPercentage}%`, background: 'var(--success)', transition: 'width 0.3s ease'}} />
          </div>
        </div>
        <button className="btn-secondary" onClick={generateICS} style={{display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
          <CalendarDays size={18} />
          Sync Calendar
        </button>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="kanban-board">
          {Object.values(columns).map(column => (
            <div className="kanban-column" key={column.id}>
              <div className="kanban-col-header">
                {column.title}
                <span style={{background: 'rgba(255,255,255,0.1)', padding: '2px 8px', borderRadius: '12px', fontSize: '0.8rem'}}>
                  {column.taskIds.length}
                </span>
              </div>
              <Droppable droppableId={column.id}>
                {(provided) => (
                  <div
                    className="kanban-task-list"
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                  >
                    {column.taskIds.map((taskId, index) => {
                      const task = tasks[taskId];
                      if(!task) return null;
                      return (
                        <Draggable key={task._id} draggableId={task._id} index={index}>
                          {(provided, snapshot) => (
                            <div
                              className="kanban-task"
                              ref={provided.innerRef}
                              {...provided.draggableProps}
                              {...provided.dragHandleProps}
                              style={{
                                ...provided.draggableProps.style,
                                opacity: snapshot.isDragging ? 0.8 : 1,
                                border: snapshot.isDragging ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)'
                              }}
                            >
                              {/* Task content */}
                              <div className="task-title" style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
                                <span>{task.title}</span>
                                <button onClick={() => deleteTask(task._id)} style={{background: 'transparent', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '2px', opacity: '0.7'}}>
                                  <Trash2 size={14} />
                                </button>
                              </div>
                              {task.description && <div style={{fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem'}}>{task.description}</div>}
                              <div className="task-meta" style={{display: 'flex', flexDirection: 'column', gap: '4px'}}>
                                <span><Clock size={12}/> Created {new Date(task.createdAt).toLocaleDateString()}</span>
                                {task.deadline && <span style={{color: 'var(--warning)'}}><CalendarDays size={12}/> Due: {new Date(task.deadline).toLocaleDateString()}</span>}
                                {task.subject && <span><strong>Subject:</strong> {task.subject}</span>}
                                {task.chapters !== undefined && task.chapters !== null && <span><strong>Chapters:</strong> {task.chapters}</span>}
                              </div>

                              <div style={{marginTop: '0.5rem'}}>
                                <div style={{height: '8px', width: '100%', background: 'var(--glass-bg)', borderRadius: '4px', border: '1px solid var(--border-color)', overflow: 'hidden'}}>
                                  <div style={{height: '100%', width: `${task.progress ?? 0}%`, background: 'var(--success)', transition: 'width 0.2s ease'}} />
                                </div>
                                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.35rem', fontSize: '0.8rem', gap: '0.35rem'}}>
                                  <span>{task.progress ?? 0}% complete</span>
                                  <div style={{display: 'flex', gap: '0.25rem'}}>
                                    <button className="btn-secondary" type="button" onClick={() => adjustTaskProgress(task._id, -10)} style={{padding: '0.2rem 0.4rem'}}>-10</button>
                                    <button className="btn-secondary" type="button" onClick={() => adjustTaskProgress(task._id, 10)} style={{padding: '0.2rem 0.4rem'}}>+10</button>
                                    <button className="btn-secondary" type="button" onClick={() => setEditingProgressId(task._id)} style={{padding: '0.2rem 0.4rem'}}>Edit</button>
                                  </div>
                                </div>
                                {editingProgressId === task._id && (
                                  <div style={{display: 'flex', gap: '0.35rem', marginTop: '0.35rem'}}>
                                    <input
                                      type="number"
                                      min="0"
                                      max="100"
                                      value={Number(task.progress ?? 0)}
                                      onChange={(e) => updateTaskProgress(task._id, e.target.value)}
                                      style={{width: '70px', padding: '0.2rem'}}
                                    />
                                    <button className="btn-primary" type="button" onClick={() => updateTaskProgress(task._id, task.progress ?? 0)} style={{padding: '0.2rem 0.4rem'}}>Save</button>
                                    <button className="btn-secondary" type="button" onClick={() => setEditingProgressId(null)} style={{padding: '0.2rem 0.4rem'}}>Cancel</button>
                                  </div>
                                )}
                              </div>

                              <div style={{marginTop: '0.5rem', display: 'flex', gap: '0.5rem'}}>
                                <button className="btn-secondary" type="button" onClick={() => setPlanTaskId(task._id)}>
                                  Plan
                                </button>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      );
                    })}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>

              {column.id === 'Todo' && (
                <div className="add-task-btn" onClick={() => setIsModalOpen(true)}>
                  <Plus size={16} style={{marginRight: '8px', verticalAlign: 'middle'}}/> Add Task
                </div>
              )}
            </div>
          ))}
        </div>
      </DragDropContext>

      {/* Modal for Adding Task */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Create New Task</h3>
              <button className="btn-close" onClick={() => setIsModalOpen(false)}><X size={20}/></button>
            </div>
            <form onSubmit={addTask}>
              <div className="form-group">
                <label>Task Title</label>
                <input 
                  type="text" 
                  value={newTaskTitle} 
                  onChange={(e) => setNewTaskTitle(e.target.value)} 
                  required 
                />
              </div>
              <div className="form-group">
                <label>Description (optional)</label>
                <input 
                  type="text" 
                  value={newTaskDesc} 
                  onChange={(e) => setNewTaskDesc(e.target.value)} 
                />
              </div>
              <div className="form-group">
                <label>Subject (optional)</label>
                <input 
                  type="text" 
                  value={newTaskSubject} 
                  onChange={(e) => setNewTaskSubject(e.target.value)} 
                />
              </div>
              <div className="form-group">
                <label>Chapters (optional)</label>
                <input 
                  type="number" 
                  min="0" 
                  value={newTaskChapters} 
                  onChange={(e) => setNewTaskChapters(e.target.value)} 
                />
              </div>
              <div className="form-group">
                <label>Deadline Date (required)</label>
                <input 
                  type="date" 
                  value={newTaskDeadline} 
                  onChange={(e) => setNewTaskDeadline(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  required
                />
              </div>
              <button type="submit" className="btn-primary full-width">Add Task</button>
            </form>
          </div>
        </div>
      )}

      {planTaskId && (() => {
        const task = tasks[planTaskId];
        const plan = generateTaskPlan(task);
        return (
          <div className="modal-overlay">
            <div className="modal-content">
              <div className="modal-header">
                <h3>Task Plan</h3>
                <button className="btn-close" onClick={() => setPlanTaskId(null)}><X size={20}/></button>
              </div>
              <div className="form-group">
                <p><strong>Task:</strong> {task?.title}</p>
                <p><strong>Subject:</strong> {task?.subject || 'N/A'}</p>
                <p><strong>Chapters:</strong> {task?.chapters ?? 0}</p>
                {task?.deadline && <p><strong>Deadline:</strong> {new Date(task.deadline).toLocaleDateString()}</p>}
              </div>
              <div className="form-group">
                <p><strong>Days until deadline:</strong> {plan?.daysLeft ?? 'N/A'}</p>
                <p><strong>Chapters per day:</strong> {plan?.perDay ?? 'N/A'}</p>
                {plan?.schedule && plan.schedule.length > 0 ? (
                  <ul>
                    {plan.schedule.map((line, i) => <li key={i}>{line}</li>)}
                  </ul>
                ) : (
                  <p>No sequenced plan data available (add subject and chapters + deadline).</p>
                )}
              </div>
              <button className="btn-secondary full-width" type="button" onClick={() => setPlanTaskId(null)}>Back</button>
            </div>
          </div>
        );
      })()}

    </div>
  );
};

export default KanbanBoard;