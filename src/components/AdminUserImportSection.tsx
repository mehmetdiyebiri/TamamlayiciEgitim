import React from 'react';
import { Upload, FileText, CheckCircle } from 'lucide-react';

interface AdminUserImportSectionProps {
  excelPreview: any[];
  handleExcelUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleImportExcel: () => void;
}

export const AdminUserImportSection: React.FC<AdminUserImportSectionProps> = ({
  excelPreview,
  handleExcelUpload,
  handleImportExcel,
}) => {
  return (
    <div className="bg-slate-50/70 p-6 sm:p-7 rounded-2xl border border-slate-100 mt-6">
      <h3 className="font-black text-lg text-blue-900 mb-6 flex items-center gap-2 uppercase tracking-tight">
        <Upload size={20} /> Toplu Kullanıcı İçe Aktar
      </h3>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <div className="bg-blue-50/50 p-5 rounded-2xl border border-blue-100 mb-6">
            <h4 className="font-bold text-blue-800 text-sm mb-2 flex items-center gap-1.5">
              <FileText size={16} /> Excel Formatı Nasıl Olmalı?
            </h4>
            <p className="text-xs text-blue-600/80 mb-3 leading-relaxed">
              Yükleyeceğiniz Excel dosyasının ilk satırı başlık olmalı ve aşağıdaki sütunları içermelidir:
            </p>
            <ul className="text-xs text-blue-700 space-y-1.5 font-medium bg-white p-3 rounded-xl border border-blue-100">
              <li className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400"></div> 1. Sütun:{' '}
                <strong className="text-blue-900">Ad Soyad</strong>
              </li>
              <li className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400"></div> 2. Sütun:{' '}
                <strong className="text-blue-900">Kullanıcı Adı</strong> (İsteğe bağlı, boş bırakılırsa otomatik üretilir)
              </li>
              <li className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400"></div> 3. Sütun:{' '}
                <strong className="text-blue-900">Şifre</strong> (İsteğe bağlı, boş bırakılırsa otomatik üretilir)
              </li>
              <li className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-400"></div> 4. Sütun:{' '}
                <strong className="text-blue-900">Rol</strong> (ogretmen, yonetici)
              </li>
            </ul>
          </div>

          <label className="relative flex flex-col items-center justify-center w-full h-40 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50/50 transition-all cursor-pointer group">
            <Upload className="text-gray-400 group-hover:text-blue-500 mb-3" size={32} />
            <span className="text-sm font-bold text-gray-600 group-hover:text-blue-700">
              Excel dosyasını seçin veya sürükleyin
            </span>
            <span className="text-xs text-gray-400 mt-1 font-medium">Sadece .xlsx veya .xls formatları</span>
            <input type="file" accept=".xlsx, .xls" onChange={handleExcelUpload} className="hidden" />
          </label>
        </div>

        <div>
          {excelPreview.length > 0 ? (
            <div className="bg-gray-50 rounded-2xl border border-gray-200 overflow-hidden flex flex-col h-full">
              <div className="p-4 bg-white border-b border-gray-200 flex justify-between items-center">
                <span className="font-bold text-sm text-gray-800 flex items-center gap-2">
                  <CheckCircle size={16} className="text-green-500" /> Önizleme ({excelPreview.length} Kayıt)
                </span>
                <button
                  onClick={handleImportExcel}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-green-700 transition-colors shadow-sm cursor-pointer"
                >
                  İçe Aktar
                </button>
              </div>
              <div className="overflow-y-auto flex-1 max-h-[300px] p-4">
                <div className="space-y-2">
                  {excelPreview.slice(0, 10).map((row: any, idx: number) => (
                    <div
                      key={idx}
                      className="bg-white p-3 rounded-xl border border-gray-100 text-xs flex justify-between items-center"
                    >
                      <span className="font-bold text-gray-800">{row.name}</span>
                      <div className="flex gap-2">
                        <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-semibold uppercase tracking-wider text-[10px]">
                          {row.role}
                        </span>
                        {row.classLevel && (
                          <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded font-semibold uppercase tracking-wider text-[10px]">
                            {row.classLevel}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                  {excelPreview.length > 10 && (
                    <div className="text-center text-xs text-gray-400 font-medium pt-2">
                      ... ve {excelPreview.length - 10} kayıt daha
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full border-2 border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center text-gray-400 p-8 text-center bg-gray-50/50">
              <FileText size={48} className="mb-4 opacity-20" />
              <p className="text-sm font-medium">Dosya yüklendiğinde önizleme burada görünecektir.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
