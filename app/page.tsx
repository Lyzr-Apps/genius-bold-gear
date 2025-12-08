'use client'

import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Send, Plus, ArrowDown } from 'lucide-react'
import parseLLMJson from '@/utils/jsonParser'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  confidence?: number
  metadata?: {
    response_type?: string
    conversation_context_used?: boolean
    processing_time?: string
    tone?: string
  }
  isLoading?: boolean
  isError?: boolean
}

interface ChatResponse {
  message?: string
  confidence?: number
  metadata?: {
    response_type?: string
    conversation_context_used?: boolean
    processing_time?: string
    tone?: string
  }
  response?: string
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [tone, setTone] = useState('friendly')
  const [showScrollButton, setShowScrollButton] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Initialize with welcome message
  useEffect(() => {
    const welcomeMessage: Message = {
      id: 'welcome',
      role: 'assistant',
      content: "Hello! I'm your AI assistant. How can I help you today?",
      timestamp: new Date(),
      confidence: 1,
      metadata: {
        response_type: 'greeting',
        conversation_context_used: false,
        tone: 'friendly'
      }
    }
    setMessages([welcomeMessage])
  }, [])

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Handle scroll visibility for floating button
  useEffect(() => {
    const handleScroll = () => {
      if (scrollAreaRef.current) {
        const { scrollTop, scrollHeight, clientHeight } = scrollAreaRef.current
        const isNearBottom = scrollHeight - (scrollTop + clientHeight) > 100
        setShowScrollButton(isNearBottom)
      }
    }

    const scrollArea = scrollAreaRef.current
    scrollArea?.addEventListener('scroll', handleScroll)
    return () => scrollArea?.removeEventListener('scroll', handleScroll)
  }, [])

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputValue.trim() || loading) return

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setLoading(true)

    // Add loading message
    const loadingMessage: Message = {
      id: 'loading',
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true
    }
    setMessages(prev => [...prev, loadingMessage])

    try {
      // Build conversation history for context
      const conversationHistory = messages
        .filter(m => !m.isLoading && !m.isError)
        .map(m => ({
          role: m.role,
          content: m.content
        }))

      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: inputValue,
          agent_id: '6936c88be6ce9b78c389a067',
          tone: tone,
          conversation_history: conversationHistory
        })
      })

      const data = await response.json()

      // Parse response with robust fallback chain
      let messageContent = ''
      let confidence = 0.85
      let metadata = {}

      if (data.success && data.response) {
        if (typeof data.response === 'string') {
          messageContent = data.response
        } else if (data.response.message) {
          messageContent = data.response.message
        } else if (data.response.response) {
          messageContent = data.response.response
        } else {
          messageContent = JSON.stringify(data.response)
        }
      } else if (data.raw_response) {
        messageContent = data.raw_response
      } else {
        messageContent = 'Unable to process response'
      }

      // Remove loading message and add actual response
      setMessages(prev => [
        ...prev.filter(m => m.id !== 'loading'),
        {
          id: Date.now().toString(),
          role: 'assistant',
          content: messageContent,
          timestamp: new Date(),
          confidence,
          metadata
        }
      ])
    } catch (error) {
      console.error('Error calling agent:', error)
      // Remove loading message and add error message
      setMessages(prev => [
        ...prev.filter(m => m.id !== 'loading'),
        {
          id: Date.now().toString(),
          role: 'assistant',
          content: 'Sorry, I encountered an error processing your request. Please try again.',
          timestamp: new Date(),
          isError: true
        }
      ])
    } finally {
      setLoading(false)
    }
  }

  // New chat handler
  const handleNewChat = () => {
    const welcomeMessage: Message = {
      id: 'welcome',
      role: 'assistant',
      content: "Hello! I'm your AI assistant. How can I help you today?",
      timestamp: new Date(),
      confidence: 1,
      metadata: {
        response_type: 'greeting',
        conversation_context_used: false,
        tone: 'friendly'
      }
    }
    setMessages([welcomeMessage])
    setInputValue('')
    inputRef.current?.focus()
  }

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-slate-50 via-purple-50 to-slate-100">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-sm shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">Chat Assistant</h1>
          <Button
            onClick={handleNewChat}
            variant="ghost"
            size="sm"
            className="text-slate-600 hover:text-slate-900"
          >
            <Plus className="w-5 h-5 mr-2" />
            New Chat
          </Button>
        </div>
      </header>

      {/* Messages Area */}
      <div
        ref={scrollAreaRef}
        className="flex-1 overflow-y-auto px-4 py-6 space-y-4 max-w-4xl mx-auto w-full"
      >
        {messages.map(message => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {message.isLoading ? (
              // Loading indicator
              <div className="flex items-center space-x-2 bg-slate-100 rounded-2xl px-6 py-4">
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
              </div>
            ) : (
              <div
                className={`max-w-sm lg:max-w-md rounded-2xl px-6 py-4 ${
                  message.role === 'user'
                    ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-br-none'
                    : message.isError
                    ? 'bg-red-50 text-red-900 border border-red-200 rounded-bl-none'
                    : 'bg-slate-100 text-slate-900 rounded-bl-none'
                }`}
              >
                <p className="text-sm leading-relaxed">{message.content}</p>
                <div className="flex items-center justify-between mt-2 text-xs gap-2">
                  <span className="opacity-70">
                    {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {message.confidence !== undefined && !message.isError && (
                    <span className="opacity-70">
                      Confidence: {Math.round(message.confidence * 100)}%
                    </span>
                  )}
                  {message.metadata?.tone && (
                    <span className="opacity-70">
                      Tone: {message.metadata.tone}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Floating Scroll Button */}
      {showScrollButton && (
        <div className="fixed bottom-24 right-8">
          <Button
            onClick={scrollToBottom}
            size="icon"
            className="rounded-full shadow-lg bg-blue-500 hover:bg-blue-600 text-white"
          >
            <ArrowDown className="w-5 h-5" />
          </Button>
        </div>
      )}

      {/* Input Area */}
      <div className="border-t border-slate-200 bg-white/80 backdrop-blur-sm">
        <div className="max-w-4xl mx-auto p-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Tone Selector */}
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-slate-700 whitespace-nowrap">
                Tone:
              </label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="friendly">Friendly</SelectItem>
                  <SelectItem value="professional">Professional</SelectItem>
                  <SelectItem value="casual">Casual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Input and Send Button */}
            <div className="flex gap-2">
              <Textarea
                ref={inputRef}
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && e.ctrlKey) {
                    handleSubmit(e as any)
                  }
                }}
                placeholder="Type your message here... (Ctrl+Enter to send)"
                className="flex-1 resize-none max-h-32 text-slate-900 placeholder-slate-500"
                rows={1}
                disabled={loading}
              />
              <Button
                type="submit"
                disabled={!inputValue.trim() || loading}
                className="bg-blue-500 hover:bg-blue-600 text-white px-6 h-auto"
              >
                <Send className="w-5 h-5" />
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
