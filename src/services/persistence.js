const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

export async function loadPersistedState() {
  const response = await fetch(`${API_URL}/api/state`)
  if (!response.ok) {
    throw new Error('Falha ao carregar dados persistidos')
  }

  return response.json()
}

export async function savePersistedState(payload) {
  const response = await fetch(`${API_URL}/api/state`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error('Falha ao salvar dados persistidos')
  }

  return response.json()
}
