function Sidebar({ users, selectedUser, setSelectedUser, unreadCounts, currentUser, searchText, setSearchText, onLogout }) {
  return (
    <aside className="flex h-auto w-full shrink-0 flex-col border-b border-slate-800 bg-slate-950/80 lg:h-full lg:w-[340px] lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4">
        <div>
          <p className="text-xs uppercase tracking-[0.26em] text-violet-300/80">Chats</p>
          <h2 className="mt-1 text-xl font-semibold text-white">{currentUser?.name || 'User'}</h2>
        </div>
        <button
          onClick={onLogout}
          className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-violet-400 hover:text-violet-200"
        >
          Logout
        </button>
      </div>

      <div className="border-b border-slate-800 px-4 py-3">
        <input
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          className="w-full rounded-2xl border border-slate-700 bg-slate-900/80 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
          placeholder="Search contacts..."
        />
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {users.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
            No users found.
          </div>
        ) : (
          users.map((user) => {
            const isSelected = selectedUser?._id === user._id;
            const statusText = user.isOnline ? 'Online' : `Last seen ${new Date(user.lastSeen).toLocaleDateString()}`;

            return (
              <button
                key={user._id}
                type="button"
                onClick={() => setSelectedUser(user)}
                className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                  isSelected ? 'border-violet-500/60 bg-violet-500/10' : 'border-transparent bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/70'
                }`}
              >
                <div className="relative">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-sky-500 text-sm font-semibold text-white shadow-lg shadow-violet-500/20">
                    {user.name?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <span
                    className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-slate-950 ${
                      user.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate font-medium text-white">{user.name}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      {unreadCounts[user._id] ? (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-violet-600 px-1.5 text-[10px] font-bold text-white">
                          {unreadCounts[user._id]}
                        </span>
                      ) : null}
                      <span className={`text-[10px] ${user.isOnline ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {user.isOnline ? 'online' : 'offline'}
                      </span>
                    </div>
                  </div>
                  <p className="truncate text-xs text-slate-400">{user.email}</p>
                  <p className="mt-1 text-[11px] text-slate-500">{statusText}</p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}

export default Sidebar;