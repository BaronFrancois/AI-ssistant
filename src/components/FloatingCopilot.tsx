import React, { useState, useRef, useEffect } from 'react';
import { DidacticLevel } from '../types';
import { getLevelConfig } from '../lib/didacticLevels';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: Date;
}

interface FloatingCopilotProps {
  activeFile: string;
  activeCode: string;
  activeError: string | null;
  didacticLevel: DidacticLevel;
}

export default function FloatingCopilot({
  activeFile,
  activeCode,
  activeError,
  didacticLevel
}: FloatingCopilotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      sender: 'assistant',
      text: "👋 Bonjour ! Je suis votre tuteur d'IAssistant.\n\nPosez-moi vos questions sur le code en cours ou sur le bug actuel. Je vous guiderai pas à pas !",
      timestamp: new Date()
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (activeError) {
      setMessages(prev => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          sender: 'assistant',
          text: `🚨 **Alerte :** \n\`${activeError}\`\n\nBesoin d'aide pour corriger ça ?`,
          timestamp: new Date()
        }
      ]);
      setIsOpen(true);
    }
  }, [activeError]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isLoading) return;

    const userMsgText = inputText.trim();
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: userMsgText,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/gemini/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: activeCode,
          error: activeError || '',
          level: didacticLevel,
          userQuestion: userMsgText,
          concept: activeFile
        })
      });

      const data = await res.json();
      
      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        sender: 'assistant',
        text: data.text || 'Je ne peux pas répondre pour le moment.',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: `❌ **Erreur** : ${err.message}`,
          timestamp: new Date()
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="absolute bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Chat Window */}
      {isOpen && (
        <div className="w-[360px] h-[480px] bg-[#1a1b1e] border border-[#2d2d2d] rounded-2xl shadow-2xl mb-4 flex flex-col overflow-hidden animate-fade-in origin-bottom-right">
          {/* Header */}
          <div className="bg-[#131415] border-b border-[#2d2d2d] px-4 py-3 flex justify-between items-center cursor-pointer" onClick={() => setIsOpen(false)}>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-purple-400 animate-pulse">auto_awesome</span>
              <span className="text-sm font-bold text-gray-200">AIssistant Copilot</span>
            </div>
            <button className="text-gray-400 hover:text-white bg-transparent border-none cursor-pointer p-1">
              <span className="material-symbols-outlined text-sm">close</span>
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3.5 bg-[#17181c]">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div key={msg.id} className={`flex flex-col max-w-[85%] ${isUser ? 'self-end items-end' : 'self-start items-start'}`}>
                  <span className="text-[9px] text-gray-500 px-1 mb-0.5">
                    {isUser ? 'Vous' : 'AI Mentor'} • {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <div
                    className={`p-3 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap shadow ${
                      isUser
                        ? 'bg-purple-600 text-white rounded-tr-none'
                        : 'bg-[#212328] text-gray-200 border border-gray-800 rounded-tl-none'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}
            {isLoading && (
              <div className="flex flex-col max-w-[80%] self-start items-start">
                <div className="p-3 rounded-2xl bg-[#212328] text-gray-400 border border-gray-800 rounded-tl-none flex items-center gap-2 text-xs">
                  <span className="material-symbols-outlined text-sm animate-spin text-purple-400">autorenew</span>
                  <span>Je réfléchis...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSendMessage} className="p-3 bg-[#131415] border-t border-[#2d2d2d] flex flex-col gap-2">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Posez une question..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isLoading}
                className="flex-1 bg-[#1e2025] text-white border border-[#33353b] rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-purple-500 placeholder-gray-500"
              />
              <button
                type="submit"
                disabled={isLoading || !inputText.trim()}
                className="px-3 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-800 disabled:opacity-40 text-white rounded-lg flex items-center justify-center cursor-pointer transition-colors active:scale-95 border-none"
              >
                <span className="material-symbols-outlined text-[16px]">send</span>
              </button>
            </div>
            <div className="flex justify-between items-center px-1">
              <span className="text-[10px] text-gray-500">
                Niveau {didacticLevel}/3 · {getLevelConfig(didacticLevel).name}
              </span>
            </div>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="w-14 h-14 bg-purple-600 hover:bg-purple-500 text-white rounded-full flex items-center justify-center shadow-[0_8px_30px_rgb(0,0,0,0.3)] hover:shadow-[0_8px_30px_rgb(147,51,234,0.4)] transition-all hover:-translate-y-1 cursor-pointer border-none group"
        >
          <span className="material-symbols-outlined text-3xl group-hover:animate-pulse">face</span>
        </button>
      )}
    </div>
  );
}
