import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';

const Home = () => {
  const navigate = useNavigate();

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black p-6 text-center overflow-hidden">
      {/* Spotlight Effect */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(212,175,55,0.15),transparent_70%)]" />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-3xl relative z-10"
      >
        <h2 className="text-gold text-sm font-bold tracking-[0.3em] mb-4">تم رصد ثغرة زمنية نشطة</h2>
        <h1 className="text-5xl md:text-7xl font-black mb-8 leading-tight">
          أنت الآن عالق في <br/> <span className="text-gold">RIFT ZONE</span>
        </h1>
        <p className="text-gray-400 text-lg mb-10 leading-relaxed max-w-xl mx-auto">
          البعد الحالي يستهلك طاقتك.. لن تفتح بوابة العودة إلا بتسجيل هويتك وتحقيق السكور المطلوب.
        </p>
        <motion.button
          whileHover={{ scale: 1.1, boxShadow: "0 0 30px rgba(212,175,55,0.3)" }}
          whileTap={{ scale: 0.9 }}
          onClick={() => navigate('/auth')}
          className="bg-gold text-black px-16 py-5 rounded-full font-black text-xl"
        >
          أريد العودة.. ابدأ التحدي
        </motion.button>
      </motion.div>
    </div>
  );
};

export default Home;