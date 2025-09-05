"use client";

import {
  AlertCircleIcon,
  CheckCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleIcon,
  EditIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { generateTasks } from "./ai";
import { createClient } from "./supabase-client";

interface Todo {
  id: string;
  title: string;
  completed: boolean;
  steps?: string[];
}

type FilterType = "all" | "active" | "completed";

export default function Home() {
  const [currentTodoId, setCurrentTodoId] = useState<string | null>(null);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [newTodoTitle, setNewTodoTitle] = useState("");
  const [editingTitle, setEditingTitle] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedTodos, setExpandedTodos] = useState<Set<string>>(new Set());
  const editInputRef = useRef<HTMLInputElement>(null);

  const [aiPrompt, setAiPrompt] = useState("");

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: fetchError } = await supabase
        .from("todos")
        .select("*")
        .order("id", { ascending: false });

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      if (data) {
        setTodos(
          data.map((item) => ({
            id: String(item.id),
            title: item.title,
            completed: item.is_completed,
            steps: item.steps || [],
          }))
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch todos");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (currentTodoId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [currentTodoId]);

  const createTodo = async (todoTitle?: string, todoSteps?: string[]) => {
    const title = todoTitle || newTodoTitle;
    if (!title.trim()) return;

    setIsLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: createError } = await supabase
        .from("todos")
        .insert({
          title: title.trim(),
          is_completed: false,
          steps: todoSteps || [],
        })
        .select()
        .single();

      if (createError) {
        throw new Error(createError.message);
      }

      if (data) {
        setTodos((prevTodos) => [
          {
            id: String(data.id),
            title: data.title,
            completed: data.is_completed,
            steps: data.steps || [],
          },
          ...prevTodos,
        ]);
        if (!todoTitle) setNewTodoTitle("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create todo");
    } finally {
      setIsLoading(false);
    }
  };

  const updateTodo = async (id: string, title: string) => {
    if (!title.trim()) return;

    setIsLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("todos")
        .update({ title: title.trim() })
        .eq("id", id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      setTodos((prevTodos) =>
        prevTodos.map((t) => (t.id === id ? { ...t, title: title.trim() } : t))
      );
      setCurrentTodoId(null);
      setEditingTitle("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update todo");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleTodoCompletion = async (id: string, completed: boolean) => {
    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("todos")
        .update({ is_completed: !completed })
        .eq("id", id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      setTodos((prevTodos) =>
        prevTodos.map((t) =>
          t.id === id ? { ...t, completed: !completed } : t
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update todo");
    }
  };

  const deleteTodo = async (id: string) => {
    setError(null);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("todos")
        .delete()
        .eq("id", id);

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      setTodos((prevTodos) => prevTodos.filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete todo");
    }
  };

  const startEditing = (todo: Todo) => {
    setCurrentTodoId(todo.id);
    setEditingTitle(todo.title);
  };

  const cancelEditing = () => {
    setCurrentTodoId(null);
    setEditingTitle("");
  };

  const toggleStepExpansion = (todoId: string) => {
    setExpandedTodos((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(todoId)) {
        newSet.delete(todoId);
      } else {
        newSet.add(todoId);
      }
      return newSet;
    });
  };

  const handleGenerateTasks = async () => {
    if (!aiPrompt.trim()) return;

    setIsLoading(true);
    setError(null);
    try {
      const { object } = await generateTasks(aiPrompt);

      // Generate tasks with steps
      for (const task of object.todos) {
        await createTodo(task.title, task.steps);
      }

      setAiPrompt("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate tasks");
    } finally {
      setIsLoading(false);
    }
  };

  const clearCompleted = async () => {
    const completedTodos = todos.filter((todo) => todo.completed);
    if (completedTodos.length === 0) return;

    setError(null);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("todos")
        .delete()
        .in(
          "id",
          completedTodos.map((todo) => todo.id)
        );

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      setTodos((prevTodos) => prevTodos.filter((todo) => !todo.completed));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to clear completed todos"
      );
    }
  };

  const markAllAsComplete = async () => {
    const incompleteTodos = todos.filter((todo) => !todo.completed);
    if (incompleteTodos.length === 0) return;

    setError(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase
        .from("todos")
        .update({ is_completed: true })
        .in(
          "id",
          incompleteTodos.map((todo) => todo.id)
        );

      if (updateError) {
        throw new Error(updateError.message);
      }

      setTodos((prevTodos) =>
        prevTodos.map((todo) =>
          incompleteTodos.some((incomplete) => incomplete.id === todo.id)
            ? { ...todo, completed: true }
            : todo
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to mark all as complete"
      );
    }
  };

  const filteredTodos = todos.filter((todo) => {
    const matchesFilter =
      filter === "all" ||
      (filter === "active" && !todo.completed) ||
      (filter === "completed" && todo.completed);

    const matchesSearch = todo.title
      .toLowerCase()
      .includes(searchQuery.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const activeTodosCount = todos.filter((todo) => !todo.completed).length;
  const completedTodosCount = todos.filter((todo) => todo.completed).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 dark:text-white mb-2">
            Todo App
          </h1>
          <p className="text-gray-600 dark:text-gray-300">
            Stay organized and get things done
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-3">
            <AlertCircleIcon className="w-5 h-5 text-red-500" />
            <p className="text-red-700 dark:text-red-300">{error}</p>
            <button
              type="button"
              onClick={() => setError(null)}
              className="ml-auto text-red-500 hover:text-red-700"
              aria-label="Dismiss error"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Add Todo Form */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 mb-6">
          <div className="flex gap-3">
            <input
              type="text"
              value={newTodoTitle}
              onChange={(e) => setNewTodoTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createTodo()}
              placeholder="What needs to be done?"
              className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={() => createTodo()}
              disabled={isLoading || !newTodoTitle.trim()}
              className="px-6 py-3 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center gap-2 font-medium"
            >
              <PlusIcon className="w-4 h-4" />
              Add
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 mb-6">
          {/* Search */}
          <div className="relative mb-4">
            <SearchIcon className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search todos..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
            />
          </div>

          {/* Filter Buttons */}
          <div className="flex flex-wrap gap-2 mb-4">
            {(["all", "active", "completed"] as FilterType[]).map(
              (filterType) => (
                <button
                  key={filterType}
                  type="button"
                  onClick={() => setFilter(filterType)}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                    filter === filterType
                      ? "bg-blue-500 text-white"
                      : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
                  }`}
                >
                  {filterType.charAt(0).toUpperCase() + filterType.slice(1)}
                </button>
              )
            )}
          </div>

          {/* Stats & Actions */}
          <div className="flex justify-between items-center text-sm text-gray-600 dark:text-gray-400">
            <div className="flex gap-4">
              <span>{activeTodosCount} active</span>
              <span>{completedTodosCount} completed</span>
              <span>{todos.length} total</span>
            </div>
            <div className="flex items-center gap-2">
              {activeTodosCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsComplete}
                  className="px-3 py-1 text-xs bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-300 rounded-lg hover:bg-green-200 dark:hover:bg-green-900/40 transition-colors"
                >
                  Mark all complete
                </button>
              )}
              {completedTodosCount > 0 && (
                <button
                  type="button"
                  onClick={clearCompleted}
                  className="px-3 py-1 text-xs bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-300 rounded-lg hover:bg-red-200 dark:hover:bg-red-900/40 transition-colors"
                >
                  Clear completed
                </button>
              )}
              <button
                type="button"
                onClick={fetchData}
                disabled={isLoading}
                className="flex items-center gap-2 px-3 py-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                <RefreshCwIcon
                  className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>
          </div>
        </div>

        {/* Todos List */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
          {filteredTodos.length === 0 ? (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              {todos.length === 0 ? (
                <div>
                  <CheckCircleIcon className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
                  <p className="text-lg font-medium mb-1">No todos yet</p>
                  <p>Add your first todo above to get started!</p>
                </div>
              ) : (
                <div>
                  <SearchIcon className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
                  <p className="text-lg font-medium mb-1">No todos found</p>
                  <p>Try adjusting your search or filter.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {filteredTodos.map((todo) => (
                <div
                  key={todo.id}
                  className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors group"
                >
                  {currentTodoId === todo.id ? (
                    <div className="flex items-center gap-3">
                      <input
                        ref={editInputRef}
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter")
                            updateTodo(todo.id, editingTitle);
                          if (e.key === "Escape") cancelEditing();
                        }}
                        className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        disabled={isLoading}
                      />
                      <button
                        type="button"
                        onClick={() => updateTodo(todo.id, editingTitle)}
                        disabled={isLoading || !editingTitle.trim()}
                        className="p-2 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg transition-colors"
                        title="Save"
                      >
                        <CheckIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelEditing}
                        className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-lg transition-colors"
                        title="Cancel"
                      >
                        <XIcon className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            toggleTodoCompletion(todo.id, todo.completed)
                          }
                          className={`p-1 rounded-full transition-colors ${
                            todo.completed
                              ? "text-green-500 hover:text-green-600"
                              : "text-gray-400 hover:text-gray-600"
                          }`}
                          title={
                            todo.completed
                              ? "Mark as incomplete"
                              : "Mark as complete"
                          }
                        >
                          {todo.completed ? (
                            <CheckCircleIcon className="w-5 h-5" />
                          ) : (
                            <CircleIcon className="w-5 h-5" />
                          )}
                        </button>

                        {todo.steps && todo.steps.length > 0 && (
                          <button
                            type="button"
                            onClick={() => toggleStepExpansion(todo.id)}
                            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
                            title={
                              expandedTodos.has(todo.id)
                                ? "Collapse steps"
                                : "Expand steps"
                            }
                          >
                            {expandedTodos.has(todo.id) ? (
                              <ChevronDownIcon className="w-4 h-4" />
                            ) : (
                              <ChevronRightIcon className="w-4 h-4" />
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          className={`flex-1 text-left transition-colors ${
                            todo.completed
                              ? "text-gray-500 dark:text-gray-400 line-through"
                              : "text-gray-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400"
                          }`}
                          onClick={() => startEditing(todo)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              startEditing(todo);
                            }
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <span>{todo.title}</span>
                            {todo.steps && todo.steps.length > 0 && (
                              <span className="text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-1 rounded-full">
                                {todo.steps.length} step
                                {todo.steps.length !== 1 ? "s" : ""}
                              </span>
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditing(todo)}
                          className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                          title="Edit"
                        >
                          <EditIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTodo(todo.id)}
                          className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Steps Display */}
                      {todo.steps &&
                        todo.steps.length > 0 &&
                        expandedTodos.has(todo.id) && (
                          <div className="mt-3 ml-6 space-y-2">
                            {todo.steps.map((step, index) => (
                              <div
                                key={`${todo.id}-step-${index}`}
                                className="flex items-start gap-2 text-sm"
                              >
                                <span className="w-5 h-5 bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300 rounded-full flex items-center justify-center text-xs font-medium mt-0.5">
                                  {index + 1}
                                </span>
                                <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                                  {step}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI Task Generation */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6 mb-6">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-2">
              AI Task Generator
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Describe what you want to accomplish and AI will generate relevant
              tasks with steps.
            </p>
          </div>

          <div className="flex gap-3">
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleGenerateTasks()}
              placeholder="e.g., 'Plan a birthday party', 'Learn React', 'Organize my workspace'..."
              className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
              disabled={isLoading}
            />
            <button
              type="button"
              onClick={handleGenerateTasks}
              disabled={isLoading || !aiPrompt.trim()}
              className="px-6 py-3 bg-purple-500 hover:bg-purple-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center gap-2 font-medium"
            >
              <PlusIcon className="w-4 h-4" />
              Generate
            </button>
          </div>
        </div>

        {/* Loading Overlay */}
        {isLoading && (
          <div className="fixed inset-0 bg-black bg-opacity-20 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-gray-800 rounded-lg p-6 flex items-center gap-3">
              <RefreshCwIcon className="w-5 h-5 animate-spin text-blue-500" />
              <span className="text-gray-700 dark:text-gray-300">
                Loading...
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
