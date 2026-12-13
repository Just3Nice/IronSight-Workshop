// Compile the actual Workshop shaders in an offscreen OpenGL ES 2 context.
#include <stdlib.h>
#include <stdio.h>
#include <assert.h>
#include <string.h>
typedef unsigned int U;
typedef void *P;
typedef unsigned char B;
extern P eglGetDisplay(P),eglCreateContext(P,P,P,int*),eglCreatePbufferSurface(P,P,int*);
extern U eglInitialize(P,int*,int*),eglBindAPI(U),eglChooseConfig(P,int*,P*,int,int*),eglMakeCurrent(P,P,P,P);
extern U glCreateShader(U),glCreateProgram(void),glGetError(void);
extern const char *glGetString(U);
extern int glGetUniformLocation(U,const char*);
extern void glShaderSource(U,int,const char**,int*),glCompileShader(U),glGetShaderiv(U,U,int*),glGetShaderInfoLog(U,int,int*,char*),glAttachShader(U,U),glBindAttribLocation(U,U,const char*),glLinkProgram(U),glGetProgramiv(U,U,int*),glGetProgramInfoLog(U,int,int*,char*),glUseProgram(U),glVertexAttrib4f(U,float,float,float,float),glVertexAttrib1f(U,float),glUniformMatrix4fv(int,int,B,const float*),glUniform1f(int,float),glUniform2f(int,float,float),glGenTextures(int,U*),glBindTexture(U,U),glTexImage2D(U,int,int,int,int,int,U,U,const void*),glTexParameteri(U,U,int),glClearColor(float,float,float,float),glClear(U),glEnable(U),glBlendFunc(U,U),glDrawArrays(U,int,int),glReadPixels(int,int,int,int,U,U,void*),glViewport(int,int,int,int);
#define T 0x0DE1
#define RGBA 0x1908
#define BYTE 0x1401
#define N 192
static U program;
static B pixels[N][N][4];
static void stage(U kind,const char *path){
 FILE*f=fopen(path,"rb");assert(f);
 char s[65536]={0};const char *src=s;assert(fread(s,1,sizeof(s)-1,f));fclose(f);
 U sh=glCreateShader(kind);glShaderSource(sh,1,&src,NULL);glCompileShader(sh);int ok;
 glGetShaderiv(sh,0x8B81,&ok);if(!ok){glGetShaderInfoLog(sh,sizeof(s),NULL,s);puts(s);exit(2);}
 glAttachShader(program,sh);
}
#define uni(name) glGetUniformLocation(program,name)
extern void glUniform1i(int,int),glActiveTexture(U),glUniform4f(int,float,float,float,float);
extern void glDisable(U),glScissor(int,int,int,int),glEnableVertexAttribArray(U),glVertexAttribPointer(U,int,U,B,int,const void*);
int main(int argc,char**argv){
 assert(argc==3);setenv("EGL_PLATFORM","surfaceless",1);
 P d=eglGetDisplay(NULL);assert(eglInitialize(d,NULL,NULL));assert(eglBindAPI(0x30A0));
 int attrs[]={0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3038},n=0;
 P cfg;assert(eglChooseConfig(d,attrs,&cfg,1,&n)&&n);
 int wh[]={0x3057,N,0x3056,N,0x3038},ver[]={0x3098,2,0x3038};
 P p=eglCreatePbufferSurface(d,cfg,wh),c=eglCreateContext(d,cfg,NULL,ver);
 assert(eglMakeCurrent(d,p,p,c));puts(glGetString(0x1F02));
 program=glCreateProgram();stage(0x8B31,argv[1]);stage(0x8B30,argv[2]);
 char *names[]={"aPos","aNrm","aUv","aZone"};
 for(int i=0;i<4;i++)glBindAttribLocation(program,i,names[i]);
 glLinkProgram(program);int ok;glGetProgramiv(program,0x8B82,&ok);
 if(!ok){char buf[2048];glGetProgramInfoLog(program,2048,NULL,buf);puts(buf);exit(2);}
 glUseProgram(program);glViewport(0,0,N,N);
 assert(uni("uSource101")>=0&&uni("uStudio101")>=0);
 glUniform4f(uni("uStudio101"),1,0,1,0);
 const float id[]={1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1};
 glUniformMatrix4fv(uni("uMV"),1,0,id);glUniformMatrix4fv(uni("uMVP"),1,0,id);
 float tri[]={-1,-1,-.7, 3,-1,-.7, -1,3,-.7};
 glVertexAttribPointer(0,3,0x1406,0,0,tri);glEnableVertexAttribArray(0);
 glVertexAttrib4f(1,0,0,1,1);glVertexAttrib4f(2,200,200,0,1);glVertexAttrib1f(3,0);
 glUniform4f(uni("uZFin[0]"),.3,.1,0,0);glUniform4f(uni("uZCol[0]"),0,0,0,1);
 const char *maps[]={"uD","uB","uE","uN","uS","uP","uNm","uMat"};
 U tex[8];glGenTextures(8,tex);
 for(int i=0;i<8;i++){
  glActiveTexture(0x84C0+i);glBindTexture(T,tex[i]);
  glTexParameteri(T,0x2801,0x2600);glTexParameteri(T,0x2800,0x2600);
  B rgb[]={i==0?255:0,i==1?255:0,0,255};
  glTexImage2D(T,0,RGBA,1,1,0,RGBA,BYTE,rgb);glUniform1i(uni(maps[i]),i);
 }
 glClearColor(0,0,0,0);glClear(0x4000);
 glEnable(0x0C11);
 for(int side=0;side<2;side++){
  glScissor(side*N/2,0,N/2,N);glUniform1f(uni("uSource101"),1-side);
  glDrawArrays(4,0,3);
 }
 glDisable(0x0C11);
 glReadPixels(0,0,N,N,RGBA,BYTE,pixels);assert(!glGetError());
 for(int y=0;y<N;y++)for(int x=0;x<N;x++){
  B *p=pixels[y][x];assert(p[3]==255);assert(x<N/2?p[0]>p[1]:p[1]>p[0]);
 }
 printf("Split: %d pixels, left R %d right G %d\n",N*N,pixels[96][95][0],pixels[96][96][1]);
 glUniform1f(uni("uSource101"),0);glDrawArrays(4,0,3);
 glReadPixels(0,0,N,N,RGBA,BYTE,pixels);assert(!glGetError());
 for(int y=0;y<N;y++)for(int x=0;x<N;x++)assert(pixels[y][x][1]>pixels[y][x][0]);
 B sample=pixels[96][96][1];
 glUniform4f(uni("uStudio101"),1,0,.5,0);glDrawArrays(4,0,3);
 glReadPixels(0,0,N,N,RGBA,BYTE,pixels);assert(!glGetError());
 assert(abs(sample-2*pixels[96][96][1])<=1);
 glVertexAttrib4f(1,-.5,.5,.7,1);glUniform1i(uni("uB"),0);
 int values[4];float rigs[4][4]={{1,0,1,0},{-1,0,1,0},{1,0,1,1},{1,0,1,-1}};
 for(int i=0;i<4;i++){
  float *v=rigs[i];glUniform4f(uni("uStudio101"),v[0],v[1],v[2],v[3]);
  glDrawArrays(4,0,3);glReadPixels(0,0,N,N,RGBA,BYTE,pixels);assert(!glGetError());
  values[i]=pixels[96][96][0];
 }
 printf("Red channel: neutral %d rotated %d warm %d cool %d\n",values[0],values[1],values[2],values[3]);
 assert(values[0]!=values[1]&&values[2]>values[0]&&values[3]<values[0]);
 puts("PASS full edited pass without split and linear brightness control");
}
