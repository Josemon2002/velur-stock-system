'use client'

import { useState, useRef, useEffect } from 'react';
import { medicinesData } from './data/medicines';

export default function Home() {
  // Final list of added medicines
  const [finalList, setFinalList] = useState([]);
  const [isClient, setIsClient] = useState(false);
  
  // History state
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [expandedHistoryIndex, setExpandedHistoryIndex] = useState(null);
  
  // Current input state
  const [currentInput, setCurrentInput] = useState({ skuCode: '', skuName: '', fullQty: '' });
  const [isOpen, setIsOpen] = useState(false);
  const [filteredMeds, setFilteredMeds] = useState([]);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [errorHighlight, setErrorHighlight] = useState(false);
  
  // App state
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const dropdownRef = useRef(null);
  const qtyInputRef = useRef(null);
  const nameInputRef = useRef(null);
  const ulRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [dropdownRef]);

  // Load history from local storage on mount
  useEffect(() => {
    setIsClient(true);
    // Load History
    const savedHistory = localStorage.getItem('stockMailHistory');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to load history");
      }
    }

    // Load Draft Data
    const savedDraft = localStorage.getItem('stockDraftList');
    if (savedDraft) {
      try {
        setFinalList(JSON.parse(savedDraft));
      } catch (e) {
        console.error("Failed to load draft list");
      }
    }
  }, []);

  // Save draft list whenever it changes
  useEffect(() => {
    if (isClient) {
      localStorage.setItem('stockDraftList', JSON.stringify(finalList));
    }
  }, [finalList, isClient]);

  // Scroll dropdown when highlighted index changes
  useEffect(() => {
    if (isOpen && highlightedIndex >= 0 && ulRef.current) {
      const activeEl = ulRef.current.children[highlightedIndex];
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex, isOpen]);

  // Handle typing in the name field
  const handleNameChange = (e) => {
    const val = e.target.value;
    setCurrentInput(prev => ({ ...prev, skuName: val, skuCode: '' }));
    
    if (val.length > 0) {
      // Escape special regex characters except user-typed asterisks
      const escapeRegex = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
      // Convert * to regex .* for wildcard matching
      const regexPattern = escapeRegex(val).replace(/\*/g, '.*');
      
      try {
        const regex = new RegExp(regexPattern, 'i');
        const matches = medicinesData.filter(m => regex.test(m.name));
        setFilteredMeds(matches);
        setIsOpen(true);
        setHighlightedIndex(matches.length > 0 ? 0 : -1);
      } catch (e) {
        // Fallback to simple includes if regex fails (e.g. malformed pattern)
        const matches = medicinesData.filter(m => 
          m.name.toLowerCase().includes(val.toLowerCase())
        );
        setFilteredMeds(matches);
        setIsOpen(true);
        setHighlightedIndex(matches.length > 0 ? 0 : -1);
      }
    } else {
      setIsOpen(false);
      setHighlightedIndex(-1);
      setFilteredMeds([]);
    }
  };

  // Select a medicine from dropdown dropdown
  const handleSelectMed = (med) => {
    setCurrentInput(prev => ({ ...prev, skuName: med.name, skuCode: med.code }));
    setIsOpen(false);
    // Focus quantity field after selection
    if (qtyInputRef.current) {
      qtyInputRef.current.focus();
    }
  };

  // Add the current item to the final list
  const handleAddItem = (e) => {
    // Prevent default form submission if triggered by enter key
    if (e && e.preventDefault) e.preventDefault();
    
    // Validation
    if (!currentInput.skuName.trim() || !currentInput.fullQty.trim() || parseInt(currentInput.fullQty) <= 0) {
      setErrorHighlight(true);
      setTimeout(() => setErrorHighlight(false), 2000);
      return;
    }

    setFinalList([...finalList, { ...currentInput }]);
    
    // Reset input
    setCurrentInput({ skuCode: '', skuName: '', fullQty: '' });
    setIsOpen(false);
    setFilteredMeds([]);
    
    // Focus back on name input for the next item
    setTimeout(() => {
      if (nameInputRef.current) {
        nameInputRef.current.focus();
      }
    }, 10);
  };

  // Remove an item from the final list
  const handleRemoveItem = (index) => {
    setFinalList(finalList.filter((_, i) => i !== index));
  };

  // Key handlers for the form
  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      if (isOpen && filteredMeds.length > 0) {
        e.preventDefault();
        setHighlightedIndex(prev => 
          prev < filteredMeds.length - 1 ? prev + 1 : prev
        );
      }
    } else if (e.key === 'ArrowUp') {
      if (isOpen && filteredMeds.length > 0) {
        e.preventDefault();
        setHighlightedIndex(prev => prev > 0 ? prev - 1 : 0);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      
      if (e.target === qtyInputRef.current) {
        handleAddItem();
      } else if (e.target === nameInputRef.current) {
        if (isOpen && filteredMeds.length > 0 && highlightedIndex >= 0) {
           handleSelectMed(filteredMeds[highlightedIndex]);
        } else {
           if (qtyInputRef.current) qtyInputRef.current.focus();
        }
      }
    } else if (e.key === 'Tab') {
      if (e.target === nameInputRef.current && isOpen && filteredMeds.length > 0) {
        e.preventDefault();
        handleSelectMed(filteredMeds[highlightedIndex >= 0 ? highlightedIndex : 0]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  // Submit the entire list to API
  const handleSubmit = async () => {
    if (finalList.length === 0) {
      setMessage('Error: Please add at least one medicine to the list first.');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: finalList }),
      });

      if (response.ok) {
        setMessage('Success! Excel generated and email sent to Thrissur Branch.');
        
        // Save to History
        const newHistoryRecord = {
          date: new Date().toLocaleString('en-IN'),
          items: finalList,
          totalQty: finalList.reduce((sum, item) => sum + parseInt(item.fullQty || 0), 0)
        };
        const updatedHistory = [newHistoryRecord, ...history].slice(0, 50); // Keep last 50
        setHistory(updatedHistory);
        localStorage.setItem('stockMailHistory', JSON.stringify(updatedHistory));

        setFinalList([]); // Clear the list on success
        localStorage.removeItem('stockDraftList'); // Clear saved draft
      } else {
        const error = await response.json();
        setMessage(`Error: ${error.message || 'Failed to send email'}`);
      }
    } catch (error) {
      setMessage(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container">
      {/* Top Navigation / Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ color: 'var(--primary)', marginBottom: '0.2rem' }}>Velur Stock Order Page</h1>
          <p style={{ color: 'var(--text-muted)' }}>Quick Entry System {isClient && finalList.length > 0 && <span style={{ color: 'var(--warning)', fontSize: '0.8rem', marginLeft: '0.5rem', fontWeight: 'bold' }}>(Unsent Draft Saved)</span>}</p>
        </div>
        <button 
          onClick={() => setShowHistory(!showHistory)}
          className="btn btn-secondary"
          style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
        >
          {showHistory ? '← Back to Entry' : 'View History'}
        </button>
      </div>

      {showHistory ? (
        <div className="glass-card animate-fade-in">
          <h2 style={{ fontSize: '1.25rem', color: 'var(--primary)', marginBottom: '1.5rem' }}>Email History</h2>
          {history.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem 0' }}>No emails sent yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {history.map((record, idx) => (
                <div key={idx} style={{ 
                  border: '1px solid var(--surface-border)', 
                  borderRadius: 'var(--radius-sm)', 
                  backgroundColor: '#ffffff',
                  overflow: 'hidden',
                  transition: 'all 0.3s ease'
                }}>
                  <div 
                    onClick={() => setExpandedHistoryIndex(expandedHistoryIndex === idx ? null : idx)}
                    style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center',
                      padding: '1rem',
                      cursor: 'pointer',
                      backgroundColor: expandedHistoryIndex === idx ? 'rgba(76, 175, 80, 0.05)' : 'transparent',
                      borderBottom: expandedHistoryIndex === idx ? '1px solid #eee' : 'none'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: '600', color: 'var(--primary)', marginBottom: '0.25rem' }}>{record.date}</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {record.items.length} unique medicines • {record.totalQty} total quantity
                      </div>
                    </div>
                    <div style={{ 
                      color: 'var(--primary)', 
                      fontSize: '1.2rem',
                      transform: expandedHistoryIndex === idx ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.3s ease'
                    }}>
                      ▼
                    </div>
                  </div>
                  
                  {expandedHistoryIndex === idx && (
                    <div className="animate-fade-in" style={{ padding: '1rem', backgroundColor: '#fafafa', borderTop: '1px solid #eee' }}>
                      <h4 style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Medicine List</h4>
                      <div style={{ maxHeight: '200px', overflowY: 'auto', paddingRight: '0.5rem' }}>
                        {record.items.map((item, i) => (
                          <div key={i} style={{ 
                            display: 'flex', 
                            justifyContent: 'space-between', 
                            fontSize: '0.9rem', 
                            padding: '0.5rem 0',
                            borderBottom: i < record.items.length - 1 ? '1px dashed #e0e0e0' : 'none'
                          }}>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              <span style={{ color: 'var(--text-muted)', width: '60px' }}>{item.skuCode}</span>
                              <span style={{ fontWeight: '500' }}>{item.skuName}</span>
                            </div>
                            <span style={{ 
                              fontWeight: '600', 
                              backgroundColor: 'var(--primary)',
                              color: 'white',
                              padding: '0.1rem 0.5rem',
                              borderRadius: '12px',
                              fontSize: '0.8rem'
                            }}>{item.fullQty}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="glass-card animate-fade-in" style={{ marginBottom: '2rem', position: 'relative', zIndex: 10 }}>

        {/* Input Section */}
        <div style={{ 
          marginTop: '2rem', 
          padding: '1.5rem', 
          backgroundColor: errorHighlight ? 'rgba(224, 108, 117, 0.1)' : '#ffffff', 
          border: `1px solid ${errorHighlight ? 'var(--error)' : 'var(--surface-border)'}`,
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-sm)',
          transition: 'all 0.3s ease'
        }}>
          <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem', color: 'var(--primary)' }}>Add Medicine</h3>
          
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            
            {/* Name Input with Autocomplete */}
            <div style={{ flex: '2', minWidth: '250px', position: 'relative' }} ref={dropdownRef}>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.4rem', color: 'var(--text-muted)', fontWeight: '600' }}>Medicine Name</label>
              <input 
                ref={nameInputRef}
                type="text" 
                className="input-field" 
                placeholder="Start typing..."
                value={currentInput.skuName}
                onChange={handleNameChange}
                onKeyDown={handleKeyDown}
                onFocus={(e) => { if(e.target.value.trim().length > 0) setIsOpen(true) }}
                style={{ borderColor: errorHighlight && !currentInput.skuName.trim() ? 'var(--error)' : '' }}
              />
              {isOpen && filteredMeds.length > 0 && (
                <ul ref={ulRef} className="autocomplete-dropdown animate-fade-in dropdown-scroll">
                  {filteredMeds.map((med, idx) => (
                    <li 
                      key={med.code} 
                      onClick={() => handleSelectMed(med)}
                      className="autocomplete-item"
                      style={{
                        backgroundColor: idx === highlightedIndex ? 'rgba(45, 90, 39, 0.08)' : 'transparent',
                        borderLeft: idx === highlightedIndex ? '3px solid var(--primary)' : '3px solid transparent'
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>{med.name}</span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{med.code}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Sku Code (Read Only, auto-filled but visible for reference) */}
            <div style={{ flex: '1', minWidth: '120px' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.4rem', color: 'var(--text-muted)', fontWeight: '600' }}>SKU Code</label>
              <input 
                type="text" 
                className="input-field" 
                placeholder="Auto"
                value={currentInput.skuCode}
                readOnly
                style={{ backgroundColor: '#f9f9f9', cursor: 'not-allowed', color: 'var(--text-muted)' }}
              />
            </div>

            {/* Quantity Input */}
            <div style={{ flex: '1', minWidth: '100px' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.4rem', color: 'var(--text-muted)', fontWeight: '600' }}>Full Qty</label>
              <input 
                ref={qtyInputRef}
                type="number" 
                className="input-field" 
                placeholder="Qty"
                value={currentInput.fullQty}
                onChange={(e) => setCurrentInput({...currentInput, fullQty: e.target.value})}
                onKeyDown={handleKeyDown}
                min="1"
                style={{ borderColor: errorHighlight && (!currentInput.fullQty || currentInput.fullQty <= 0) ? 'var(--error)' : '' }}
              />
            </div>

            {/* Add Button */}
            <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '2px' }}>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.4rem', color: 'transparent' }}>Add</label>
              <button 
                type="button" 
                onClick={handleAddItem}
                className="btn btn-secondary"
                style={{ height: '44px' }}
              >
                Add / Enter
              </button>
            </div>
          </div>
          {errorHighlight && (
            <div style={{ color: 'var(--error)', fontSize: '0.85rem', marginTop: '0.5rem', fontWeight: '500' }}>
              * Both Medicine Name and Quantity are required.
            </div>
          )}
        </div>
      </div>

      {/* Final List Section */}
      {finalList.length > 0 && (
        <div className="glass-card animate-fade-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.25rem', color: 'var(--primary)' }}>Final List ({finalList.length} items)</h2>
            <button 
              type="button" 
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={loading}
              style={{ cursor: loading ? 'wait' : 'pointer' }}
            >
              {loading ? 'Sending...' : 'Send Excel Email'}
            </button>
          </div>
          
          <div className="table-wrapper" style={{ overflow: 'visible' }}>
            <table>
              <thead>
                <tr>
                  <th style={{ width: '15%' }}>SKU Code</th>
                  <th style={{ width: '55%' }}>Medicine Name</th>
                  <th style={{ width: '15%' }}>Quantity</th>
                  <th style={{ width: '15%', textAlign: 'center' }}>Remove</th>
                </tr>
              </thead>
              <tbody>
                {finalList.map((item, index) => (
                  <tr key={index} style={{ animation: 'fadeIn 0.3s ease-out' }}>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{item.skuCode || 'None'}</td>
                    <td style={{ fontWeight: '500' }}>{item.skuName}</td>
                    <td>
                      <span style={{ 
                        backgroundColor: 'var(--primary)', 
                        color: 'white', 
                        padding: '0.25rem 0.75rem', 
                        borderRadius: '20px',
                        fontWeight: '600',
                        fontSize: '0.9rem'
                      }}>
                        {item.fullQty}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button 
                        type="button" 
                        onClick={() => handleRemoveItem(index)}
                        style={{ 
                          background: 'none', 
                          border: 'none', 
                          color: 'var(--error)', 
                          fontSize: '1.2rem', 
                          fontWeight: 'bold',
                          cursor: 'pointer',
                          padding: '0.2rem 0.5rem',
                          borderRadius: '4px'
                        }}
                        title="Remove item"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {message && (
            <div style={{ 
              marginTop: '1.5rem', 
              padding: '1rem', 
              borderRadius: 'var(--radius-sm)',
              backgroundColor: message.includes('Error') ? 'rgba(224, 108, 117, 0.1)' : 'rgba(108, 193, 132, 0.1)',
              color: message.includes('Error') ? 'var(--error)' : 'var(--success)',
              textAlign: 'center',
              fontWeight: '600'
            }}>
              {message}
            </div>
          )}
        </div>
      )}
      </>
      )}
    </main>
  );
}
