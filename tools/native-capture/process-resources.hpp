#pragma once
#include <windows.h>
#include <psapi.h>
#include "vendor/json.hpp"
namespace ember_process_resources {
inline uint64_t time100ns(const FILETIME &time){return(uint64_t(time.dwHighDateTime)<<32)|time.dwLowDateTime;}
inline nlohmann::json read(){
 nlohmann::json result={{"pid",GetCurrentProcessId()}};const auto process=GetCurrentProcess();FILETIME created{},exited{},kernel{},user{};if(GetProcessTimes(process,&created,&exited,&kernel,&user)){result["cpuTime100ns"]=time100ns(kernel)+time100ns(user);result["createdAt100ns"]=std::to_string(time100ns(created));}
 using MemoryFn=BOOL(WINAPI*)(HANDLE,PPROCESS_MEMORY_COUNTERS,DWORD);static const auto memoryFn=reinterpret_cast<MemoryFn>(GetProcAddress(GetModuleHandleW(L"kernel32.dll"),"K32GetProcessMemoryInfo"));PROCESS_MEMORY_COUNTERS_EX memory{};memory.cb=sizeof(memory);
 if(memoryFn&&memoryFn(process,reinterpret_cast<PPROCESS_MEMORY_COUNTERS>(&memory),sizeof(memory))){result["workingSetBytes"]=memory.WorkingSetSize;result["peakWorkingSetBytes"]=memory.PeakWorkingSetSize;result["privateBytes"]=memory.PrivateUsage;result["pageFaults"]=memory.PageFaultCount;}
 DWORD handles=0;if(GetProcessHandleCount(process,&handles))result["handles"]=handles;IO_COUNTERS io{};if(GetProcessIoCounters(process,&io)){result["ioReadBytes"]=io.ReadTransferCount;result["ioWriteBytes"]=io.WriteTransferCount;}
 MEMORYSTATUSEX system{};system.dwLength=sizeof(system);if(GlobalMemoryStatusEx(&system)){result["systemRamBytes"]=system.ullTotalPhys;result["systemAvailableRamBytes"]=system.ullAvailPhys;result["systemCommitLimitBytes"]=system.ullTotalPageFile;result["systemAvailableCommitBytes"]=system.ullAvailPageFile;}
 return result;
}
}
